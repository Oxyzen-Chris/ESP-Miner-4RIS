#include <inttypes.h>
#include <pthread.h>
#include <stdio.h>
#include <string.h>
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "global_state.h"
#include "history_store.h"

static const char * TAG = "history";

typedef struct {
    uint32_t t;      // uptime seconds at the end of the bucket
    float hr;        // GH/s
    int16_t temp10;  // ASIC temperature, 0.1 C
    int16_t vr10;    // VR temperature, 0.1 C
    uint16_t power10; // 0.1 W
    uint16_t err100; // error percentage, 0.01 %
    uint16_t freq;   // MHz
    uint16_t volt;   // core voltage, mV
} history_point_t;

typedef struct {
    double hr, temp, vr, power, err, freq, volt;
    uint32_t n;
} history_acc_t;

typedef struct {
    history_point_t * buf;
    uint16_t cap, head, count;
    uint32_t step_s;
    history_acc_t acc;
    uint32_t acc_start_s;
} history_tier_t;

static history_tier_t tiers[2] = {
    { .cap = 1440, .step_s = 60 },
    { .cap = 1008, .step_s = 600 },
};
static pthread_mutex_t history_lock = PTHREAD_MUTEX_INITIALIZER;
static bool alloc_tried;

static bool ensure_alloc(void)
{
    if (alloc_tried) return tiers[0].buf && tiers[1].buf;
    alloc_tried = true;
    for (int i = 0; i < 2; i++) {
        tiers[i].buf = heap_caps_calloc(tiers[i].cap, sizeof(history_point_t), MALLOC_CAP_SPIRAM);
        if (!tiers[i].buf) {
            ESP_LOGW(TAG, "No PSRAM for the long-term history, disabled");
            return false;
        }
    }
    return true;
}

static void acc_add(history_acc_t * a, float hr, float temp, float vr, float power, float err, float freq, float volt)
{
    a->hr += hr; a->temp += temp; a->vr += vr; a->power += power;
    a->err += err; a->freq += freq; a->volt += volt;
    a->n++;
}

static void tier_push(history_tier_t * tier, uint32_t t, history_point_t * out)
{
    history_acc_t * a = &tier->acc;
    history_point_t p = {
        .t = t,
        .hr = (float) (a->hr / a->n),
        .temp10 = (int16_t) (a->temp / a->n * 10.0),
        .vr10 = (int16_t) (a->vr / a->n * 10.0),
        .power10 = (uint16_t) (a->power / a->n * 10.0),
        .err100 = (uint16_t) (a->err / a->n * 100.0),
        .freq = (uint16_t) (a->freq / a->n + 0.5),
        .volt = (uint16_t) (a->volt / a->n + 0.5),
    };
    tier->buf[tier->head] = p;
    tier->head = (tier->head + 1) % tier->cap;
    if (tier->count < tier->cap) tier->count++;
    memset(a, 0, sizeof(*a));
    tier->acc_start_s = t;
    if (out) *out = p;
}

void history_store_sample(GlobalState * GLOBAL_STATE)
{
    if (!GLOBAL_STATE->psram_is_available || !ensure_alloc()) return;

    SystemModule * sys = &GLOBAL_STATE->SYSTEM_MODULE;
    PowerManagementModule * pm = &GLOBAL_STATE->POWER_MANAGEMENT_MODULE;
    uint32_t now_s = (uint32_t) (esp_timer_get_time() / 1000000);
    float err = sys->error_percentage;
    if (err < 0) err = 0;
    if (err > 600) err = 600;

    pthread_mutex_lock(&history_lock);
    history_tier_t * t0 = &tiers[0];
    history_tier_t * t1 = &tiers[1];
    if (t0->acc.n == 0 && t0->count == 0) t0->acc_start_s = now_s;
    acc_add(&t0->acc, sys->current_hashrate, pm->chip_temp_avg, pm->vr_temp, pm->power, err, pm->frequency_value, pm->core_voltage);
    if (now_s - t0->acc_start_s >= t0->step_s) {
        history_point_t p;
        tier_push(t0, now_s, &p);
        if (t1->acc.n == 0 && t1->count == 0) t1->acc_start_s = now_s - t0->step_s;
        acc_add(&t1->acc, p.hr, p.temp10 / 10.0f, p.vr10 / 10.0f, p.power10 / 10.0f, p.err100 / 100.0f, p.freq, p.volt);
        if (now_s - t1->acc_start_s >= t1->step_s) tier_push(t1, now_s, NULL);
    }
    pthread_mutex_unlock(&history_lock);
}

#define HISTORY_CHUNK_POINTS 32

esp_err_t history_store_send_json(httpd_req_t * req, history_range_t range)
{
    history_tier_t * tier = &tiers[range == HISTORY_RANGE_7D ? 1 : 0];
    char buf[HISTORY_CHUNK_POINTS * 72 + 160];
    history_point_t pts[HISTORY_CHUNK_POINTS];

    uint32_t now_s = (uint32_t) (esp_timer_get_time() / 1000000);
    int len = snprintf(buf, sizeof(buf),
                       "{\"range\":\"%s\",\"step\":%" PRIu32 ",\"now\":%" PRIu32 ","
                       "\"fields\":[\"t\",\"hr\",\"temp\",\"vr\",\"power\",\"err\",\"freq\",\"volt\"],\"data\":[",
                       range == HISTORY_RANGE_7D ? "7d" : "24h", tier->step_s, now_s);
    if (httpd_resp_send_chunk(req, buf, len) != ESP_OK) return ESP_FAIL;

    pthread_mutex_lock(&history_lock);
    uint16_t count = tier->buf ? tier->count : 0;
    uint16_t start = (uint16_t) ((tier->head + tier->cap - count) % tier->cap);
    pthread_mutex_unlock(&history_lock);

    bool first = true;
    for (uint16_t done = 0; done < count;) {
        uint16_t n = count - done > HISTORY_CHUNK_POINTS ? HISTORY_CHUNK_POINTS : count - done;
        // Copy under the lock; the oldest points may be overwritten meanwhile, which only shifts the window
        pthread_mutex_lock(&history_lock);
        for (uint16_t k = 0; k < n; k++) pts[k] = tier->buf[(start + done + k) % tier->cap];
        pthread_mutex_unlock(&history_lock);

        len = 0;
        for (uint16_t k = 0; k < n; k++) {
            const history_point_t * p = &pts[k];
            len += snprintf(buf + len, sizeof(buf) - len, "%s[%" PRIu32 ",%.1f,%.1f,%.1f,%.1f,%.2f,%u,%u]",
                            first ? "" : ",", p->t, p->hr, p->temp10 / 10.0f, p->vr10 / 10.0f, p->power10 / 10.0f,
                            p->err100 / 100.0f, (unsigned) p->freq, (unsigned) p->volt);
            first = false;
        }
        if (httpd_resp_send_chunk(req, buf, len) != ESP_OK) return ESP_FAIL;
        done += n;
    }

    if (httpd_resp_send_chunk(req, "]}", 2) != ESP_OK) return ESP_FAIL;
    return httpd_resp_send_chunk(req, NULL, 0);
}
