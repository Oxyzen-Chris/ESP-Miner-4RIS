#include <string.h>
#include <stdlib.h>
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "proof.h"
#include "utils.h"

static const char *TAG = "proof";

typedef struct {
    char *job_id;
    char *coinbase_1;
    char *coinbase_2;
    char *extranonce1;
    int extranonce2_len;
    uint8_t *branches; // n * 32 bytes, stratum order
    size_t n_branches;
} tpl_t;

typedef struct {
    bool valid;
    bool has_tpl;
    tpl_t tpl;
    char job_id[BM_JOBID_MAX];
    char extranonce2[BM_EXTRANONCE2_MAX];
    uint8_t header[80];
    uint32_t job_version;
    uint32_t rolled_version;
    uint32_t version_bits;
    uint32_t ntime;
    uint32_t nbits;
    uint32_t nonce;
    double diff;
    double pool_diff;
} best_t;

static tpl_t s_tpl;
static best_t s_best;
static SemaphoreHandle_t s_lock;
static portMUX_TYPE s_init_mux = portMUX_INITIALIZER_UNLOCKED;

static bool lock(void)
{
    if (s_lock == NULL) {
        portENTER_CRITICAL(&s_init_mux);
        if (s_lock == NULL) s_lock = xSemaphoreCreateMutex();
        portEXIT_CRITICAL(&s_init_mux);
    }
    return s_lock != NULL && xSemaphoreTake(s_lock, pdMS_TO_TICKS(200)) == pdTRUE;
}

static void unlock(void)
{
    xSemaphoreGive(s_lock);
}

static void tpl_free(tpl_t *t)
{
    free(t->job_id);
    free(t->coinbase_1);
    free(t->coinbase_2);
    free(t->extranonce1);
    free(t->branches);
    memset(t, 0, sizeof(*t));
}

static bool tpl_copy(tpl_t *dst, const tpl_t *src)
{
    memset(dst, 0, sizeof(*dst));
    dst->job_id = strdup(src->job_id ? src->job_id : "");
    dst->coinbase_1 = strdup(src->coinbase_1 ? src->coinbase_1 : "");
    dst->coinbase_2 = strdup(src->coinbase_2 ? src->coinbase_2 : "");
    dst->extranonce1 = strdup(src->extranonce1 ? src->extranonce1 : "");
    dst->extranonce2_len = src->extranonce2_len;
    dst->n_branches = src->n_branches;
    if (src->n_branches > 0) {
        dst->branches = malloc(src->n_branches * 32);
        if (dst->branches) memcpy(dst->branches, src->branches, src->n_branches * 32);
        else dst->n_branches = 0;
    }
    if (!dst->job_id || !dst->coinbase_1 || !dst->coinbase_2 || !dst->extranonce1) {
        tpl_free(dst);
        return false;
    }
    return true;
}

void proof_note_template(const mining_notify *n, const char *extranonce1, int extranonce2_len)
{
    if (!n || !n->job_id || !n->coinbase_1 || !n->coinbase_2 || !extranonce1) return;

    if (s_tpl.job_id && strcmp(s_tpl.job_id, n->job_id) == 0 &&
        s_tpl.extranonce1 && strcmp(s_tpl.extranonce1, extranonce1) == 0 &&
        s_tpl.extranonce2_len == extranonce2_len) {
        return;
    }
    if (n->n_merkle_branches > MAX_MERKLE_BRANCHES || !lock()) return;

    tpl_free(&s_tpl);
    s_tpl.job_id = strdup(n->job_id);
    s_tpl.coinbase_1 = strdup(n->coinbase_1);
    s_tpl.coinbase_2 = strdup(n->coinbase_2);
    s_tpl.extranonce1 = strdup(extranonce1);
    s_tpl.extranonce2_len = extranonce2_len;
    if (n->n_merkle_branches > 0 && n->merkle_branches) {
        s_tpl.branches = malloc(n->n_merkle_branches * 32);
        if (s_tpl.branches) {
            memcpy(s_tpl.branches, n->merkle_branches, n->n_merkle_branches * 32);
            s_tpl.n_branches = n->n_merkle_branches;
        }
    }
    if (!s_tpl.job_id || !s_tpl.coinbase_1 || !s_tpl.coinbase_2 || !s_tpl.extranonce1) {
        tpl_free(&s_tpl);
    }
    unlock();
}

void proof_capture(const bm_job *job, uint32_t rolled_version, uint32_t nonce, double diff, uint32_t version_bits)
{
    if (!job || !lock()) return;

    if (s_best.has_tpl) tpl_free(&s_best.tpl);
    memset(&s_best, 0, sizeof(s_best));

    // Same 80-byte layout as test_nonce_value()
    memcpy(s_best.header, &rolled_version, 4);
    reverse_32bit_words(job->prev_block_hash, s_best.header + 4);
    reverse_32bit_words(job->merkle_root, s_best.header + 36);
    memcpy(s_best.header + 68, &job->ntime, 4);
    memcpy(s_best.header + 72, &job->target, 4);
    memcpy(s_best.header + 76, &nonce, 4);

    snprintf(s_best.job_id, sizeof(s_best.job_id), "%s", job->jobid);
    snprintf(s_best.extranonce2, sizeof(s_best.extranonce2), "%s", job->extranonce2);
    s_best.job_version = job->version;
    s_best.rolled_version = rolled_version;
    s_best.version_bits = version_bits;
    s_best.ntime = job->ntime;
    s_best.nbits = job->target;
    s_best.nonce = nonce;
    s_best.diff = diff;
    s_best.pool_diff = job->pool_diff;

    // The coinbase is only known if the template is still the one this job was built from
    if (s_tpl.job_id && strcmp(s_tpl.job_id, job->jobid) == 0) {
        s_best.has_tpl = tpl_copy(&s_best.tpl, &s_tpl);
    }
    s_best.valid = true;
    ESP_LOGI(TAG, "Best-share proof captured (job %s, diff %.0f, coinbase %s)", job->jobid, diff,
             s_best.has_tpl ? "kept" : "unavailable");
    unlock();
}

static void add_hex(cJSON *o, const char *key, const uint8_t *buf, size_t len)
{
    char *hex = malloc(len * 2 + 1);
    if (!hex) return;
    bin2hex(buf, len, hex, len * 2 + 1);
    cJSON_AddStringToObject(o, key, hex);
    free(hex);
}

static cJSON *tpl_json(const tpl_t *t)
{
    cJSON *o = cJSON_CreateObject();
    cJSON_AddStringToObject(o, "jobId", t->job_id);
    cJSON_AddStringToObject(o, "coinbase1", t->coinbase_1);
    cJSON_AddStringToObject(o, "coinbase2", t->coinbase_2);
    cJSON_AddStringToObject(o, "extranonce1", t->extranonce1);
    cJSON_AddNumberToObject(o, "extranonce2Len", t->extranonce2_len);
    cJSON *br = cJSON_AddArrayToObject(o, "merkleBranches");
    for (size_t i = 0; i < t->n_branches; i++) {
        char hex[65];
        bin2hex(t->branches + i * 32, 32, hex, sizeof(hex));
        cJSON_AddItemToArray(br, cJSON_CreateString(hex));
    }
    return o;
}

cJSON *proof_to_json(void)
{
    cJSON *root = cJSON_CreateObject();
    if (!root) return NULL;
    if (!lock()) return root;

    if (s_tpl.job_id) {
        cJSON_AddItemToObject(root, "template", tpl_json(&s_tpl));
    }
    if (s_best.valid) {
        cJSON *b = cJSON_AddObjectToObject(root, "best");
        add_hex(b, "header", s_best.header, 80);
        cJSON_AddStringToObject(b, "jobId", s_best.job_id);
        cJSON_AddStringToObject(b, "extranonce2", s_best.extranonce2);
        cJSON_AddNumberToObject(b, "jobVersion", s_best.job_version);
        cJSON_AddNumberToObject(b, "rolledVersion", s_best.rolled_version);
        cJSON_AddNumberToObject(b, "versionBits", s_best.version_bits);
        cJSON_AddNumberToObject(b, "ntime", s_best.ntime);
        cJSON_AddNumberToObject(b, "nbits", s_best.nbits);
        cJSON_AddNumberToObject(b, "nonce", s_best.nonce);
        cJSON_AddNumberToObject(b, "difficulty", s_best.diff);
        cJSON_AddNumberToObject(b, "poolDifficulty", s_best.pool_diff);
        if (s_best.has_tpl) {
            cJSON_AddItemToObject(b, "template", tpl_json(&s_best.tpl));
        }
    }
    unlock();
    return root;
}
