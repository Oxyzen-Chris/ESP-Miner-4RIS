#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include "esp_log.h"
#include "esp_timer.h"
#include "global_state.h"
#include "nvs_config.h"
#include "asic_common.h"
#include "asic.h"
#include "autotune.h"

static const char * TAG = "autotune";

// Search bounds (never exceeded unless the user already configured higher values)
#define AT_F_MIN_MHZ        400.0f
#define AT_F_MAX_MHZ        690.0f   // hardware maximum; the per-device ceiling is the NVS key at_fmax (v3.1.6)
#define AT_F_HUNT_MAX_MHZ   900.0f   // v3.1.26: block hunt mode ceiling (NVS at_hfmax, 690..900)
#define AT_V_MAX_MV         1200
#define AT_V_HUNT_MAX_MV    1250     // v3.1.26: hunt mode may climb voltage further above 800 MHz
#define AT_REF_WINDOWS      3        // v3.1.26: consecutive clean windows (~9 min) before a point becomes the stable reference
#define AT_V_PARSE_MAX_MV   1300     // accepted when reading the voltage maps
#define AT_FAST_STEP_MHZ    10.0f    // v3.1.5: bigger step while far from the ceiling
#define AT_FAST_MARGIN_MHZ  20.0f    // use the big step only if at least this far below the ceiling
#define AT_RETUNE_US        (6LL * 3600 * 1000000) // v3.1.5: re-run the voltage descent every 6 h at the ceiling
#define AT_MAP_F0           400      // voltage memory: 5 MHz slots from 400 MHz
#define AT_MAP_N            101      // 400..900 MHz
#define AT_V_MIN_MV         1000     // v3.1.4: undervolt floor
#define AT_DESC_ERR_PCT     1.0f     // v3.1.4: keep lowering voltage while errors stay below this
#define AT_STEP_MHZ         5.0f
#define AT_STEP_MV          10
#define AT_MAX_V_RAISES     3       // voltage raises allowed per frequency step

// Hard limits: immediate back-off
#define AT_HARD_TEMP_C      64.0f
#define AT_HARD_VR_TEMP_C   88.0f
#define AT_HARD_POWER_W     26.0f

// Soft limits: stop climbing, no back-off
#define AT_SOFT_TEMP_C      58.0f
#define AT_SOFT_VR_TEMP_C   80.0f
#define AT_SOFT_POWER_W     24.0f
#define AT_MAX_JTH_DEFAULT  17.5f   // overridden per device by the NVS key at_jth10 (tenths of J/TH)

// v3.1.22: block hunt mode, hashrate first: J/TH ignored, wider soft limits, same hard temperatures
// v3.1.23: hunt soft ASIC limit is configurable (at_htemp, 60-66 C), hard = soft + 4 C, still under the 75 C firmware throttle
#define AT_HUNT_SOFT_TEMP_MIN_C 60
#define AT_HUNT_SOFT_TEMP_MAX_C 66
#define AT_HUNT_HARD_MARGIN_C   4.0f
#define AT_HUNT_SOFT_VR_TEMP_C  82.0f
#define AT_HUNT_SOFT_POWER_W    32.0f   // v3.1.26: 850+ MHz needs ~30 W (was 28 / 30)
#define AT_HUNT_HARD_POWER_W    35.0f

// Stability criteria, averaged over a window
#define AT_ERR_OK_PCT       1.8f    // below: stable, may climb
#define AT_ERR_HI_PCT       3.0f    // above: unstable
#define AT_RATIO_MIN        0.92f   // measured / expected hashrate
#define AT_COMM_MAX         5       // v3.1.21: UART errors tolerated per window before it counts as unstable

#define AT_SETTLE_US        (45LL * 1000000)
#define AT_WINDOW_US        (180LL * 1000000)
#define AT_SAMPLE_US        (1000LL * 1000)

// v3.1.11 (piste 8): thermal trend model, 30 s samples over up to 10 min
#define AT_TBUF_N           20
#define AT_TSAMPLE_US       (30LL * 1000000)
#define AT_TMIN_SAMPLES     12      // 6 min of stable operating point before the slope is trusted
#define AT_TREND_BLOCK      0.15f   // degC/min: rising faster than this near the soft limit blocks the climb
#define AT_THERMAL_BACKOFF_GAP_US (20LL * 60 * 1000000)
// v3.1.11 (piste 7): hash domain balance, weakest domain / mean
#define AT_MAX_DOMAINS      8
#define AT_DOMAIN_MIN       0.70f

static struct {
    bool init;
    bool was_active;
    autotune_state_t state;
    float f, ceil_f, lkg_f;
    uint16_t v, lkg_v;
    uint8_t v_raises;
    bool descending;
    int64_t t_desc_us;
    float last_step;
    bool vmap_loaded, vmap_dirty, vfail_dirty;
    uint16_t fmax_cfg;
    bool hunt;
    uint16_t hunt_fmax_cfg;
    uint16_t hunt_temp_cfg;
    uint16_t desc_start_v;
    float base_f;
    uint16_t base_v;
    uint32_t overheat_events;
    int64_t t_state_us, t_sample_us;
    double err_sum, ratio_sum, power_sum;
    float temp_max, vr_max;
    uint32_t n;
    uint32_t comm_errors0;
    float tbuf[AT_TBUF_N];
    uint8_t tn;
    int64_t t_tsample_us, t_thermal_backoff_us;
    float ring_f;
    uint16_t ring_v;
    double dom_min_ratio_sum;
    double dom_sum[AT_MAX_DOMAINS];
    uint32_t dom_n;
    float ok_f;
    uint16_t ok_v;
    uint8_t ok_n;
} s;

static float soft_temp(void)  { return s.hunt ? (float) s.hunt_temp_cfg : AT_SOFT_TEMP_C; }
static float hard_temp(void)  { return s.hunt ? (float) s.hunt_temp_cfg + AT_HUNT_HARD_MARGIN_C : AT_HARD_TEMP_C; }
static float soft_vr(void)    { return s.hunt ? AT_HUNT_SOFT_VR_TEMP_C : AT_SOFT_VR_TEMP_C; }
static uint16_t v_cap(void) { return s.hunt ? AT_V_HUNT_MAX_MV : AT_V_MAX_MV; }
static float soft_power(void) { return s.hunt ? AT_HUNT_SOFT_POWER_W : AT_SOFT_POWER_W; }
static float hard_power(void) { return s.hunt ? AT_HUNT_HARD_POWER_W : AT_HARD_POWER_W; }

static uint32_t comm_errors(void)
{
    asic_rx_stats_t rx;
    asic_get_rx_stats(&rx);
    return rx.crc_errors + rx.preamble_errors + rx.length_errors;
}

static uint16_t vmap[AT_MAP_N]; // lowest voltage validated stable (err <= 1%) per frequency, 0 = unknown
static void vfail_load(void);

static int vmap_slot(float f)
{
    int i = (int) ((f - AT_MAP_F0) / 5.0f + 0.5f);
    return (i >= 0 && i < AT_MAP_N) ? i : -1;
}

static void vmap_load(void)
{
    if (s.vmap_loaded) return;
    s.vmap_loaded = true;
    vfail_load();
    memset(vmap, 0, sizeof(vmap));
    char * str = nvs_config_get_string(NVS_CONFIG_AUTOTUNE_VMAP);
    if (!str) return;
    const char * p = str;
    while (*p) {
        char * end;
        long f = strtol(p, &end, 10);
        if (*end != ':') break;
        long v = strtol(end + 1, &end, 10);
        int i = vmap_slot((float) f);
        if (i >= 0 && v >= AT_V_MIN_MV && v <= AT_V_PARSE_MAX_MV) vmap[i] = (uint16_t) v;
        if (*end != ',') break;
        p = end + 1;
    }
    free(str);
}

static void vmap_save(void)
{
    if (!s.vmap_dirty) return;
    s.vmap_dirty = false;
    char buf[AT_MAP_N * 10 + 1];
    size_t len = 0;
    buf[0] = 0;
    for (int i = 0; i < AT_MAP_N; i++) {
        if (!vmap[i]) continue;
        len += snprintf(buf + len, sizeof(buf) - len, "%s%d:%u", len ? "," : "", AT_MAP_F0 + 5 * i, (unsigned) vmap[i]);
    }
    nvs_config_set_string(NVS_CONFIG_AUTOTUNE_VMAP, buf);
    ESP_LOGI(TAG, "Voltage map saved: %s", buf);
}

static uint16_t vmap_get(float f)
{
    int i = vmap_slot(f);
    return i >= 0 ? vmap[i] : 0;
}

static void vmap_update(float f, uint16_t v, bool stable_ok, bool bad)
{
    int i = vmap_slot(f);
    if (i < 0) return;
    if (stable_ok && (vmap[i] == 0 || v < vmap[i])) {
        vmap[i] = v;
        s.vmap_dirty = true;
    } else if (bad && vmap[i] && vmap[i] <= v) {
        vmap[i] = 0; // remembered voltage no longer holds (temperature, ageing)
        s.vmap_dirty = true;
    }
}

static uint16_t vfail[AT_MAP_N]; // v3.1.6: lowest voltage seen failing the descent per frequency, 0 = none

static void vfail_load(void)
{
    memset(vfail, 0, sizeof(vfail));
    char * str = nvs_config_get_string(NVS_CONFIG_AUTOTUNE_VFAIL);
    if (!str) return;
    const char * p = str;
    while (*p) {
        char * end;
        long f = strtol(p, &end, 10);
        if (*end != ':') break;
        long v = strtol(end + 1, &end, 10);
        int i = vmap_slot((float) f);
        if (i >= 0 && v >= AT_V_MIN_MV && v <= AT_V_PARSE_MAX_MV) vfail[i] = (uint16_t) v;
        if (*end != ',') break;
        p = end + 1;
    }
    free(str);
}

static void vfail_save(void)
{
    if (!s.vfail_dirty) return;
    s.vfail_dirty = false;
    char buf[AT_MAP_N * 10 + 1];
    size_t len = 0;
    buf[0] = 0;
    for (int i = 0; i < AT_MAP_N; i++) {
        if (!vfail[i]) continue;
        len += snprintf(buf + len, sizeof(buf) - len, "%s%d:%u", len ? "," : "", AT_MAP_F0 + 5 * i, (unsigned) vfail[i]);
    }
    nvs_config_set_string(NVS_CONFIG_AUTOTUNE_VFAIL, buf);
    ESP_LOGI(TAG, "Failure map saved: %s", buf);
}

static uint16_t vfail_get(float f)
{
    int i = vmap_slot(f);
    return i >= 0 ? vfail[i] : 0;
}

static void vfail_set(float f, uint16_t v)
{
    int i = vmap_slot(f);
    if (i < 0 || (vfail[i] && vfail[i] >= v)) return;
    vfail[i] = v;
    s.vfail_dirty = true;
}

static void vfail_clear(float f)
{
    int i = vmap_slot(f);
    if (i < 0 || !vfail[i]) return;
    vfail[i] = 0;
    s.vfail_dirty = true;
}

static void end_descent(int64_t now)
{
    s.descending = false;
    s.t_desc_us = now;
}
static void set_state(GlobalState * g, autotune_state_t st, int64_t now)
{
    s.state = st;
    s.t_state_us = now;
    s.t_sample_us = now;
    s.err_sum = s.ratio_sum = s.power_sum = 0;
    s.temp_max = s.vr_max = 0;
    s.n = 0;
    s.dom_min_ratio_sum = 0;
    s.dom_n = 0;
    memset(s.dom_sum, 0, sizeof(s.dom_sum));
    s.comm_errors0 = comm_errors();
    g->POWER_MANAGEMENT_MODULE.autotune_state = st;
}

static void persist_lkg(void)
{
    bool f_changed = nvs_config_get_float(NVS_CONFIG_ASIC_FREQUENCY) != s.lkg_f;
    bool v_changed = nvs_config_get_u16(NVS_CONFIG_ASIC_VOLTAGE) != s.lkg_v;
    if (f_changed) nvs_config_set_float(NVS_CONFIG_ASIC_FREQUENCY, s.lkg_f);
    if (v_changed) nvs_config_set_u16(NVS_CONFIG_ASIC_VOLTAGE, s.lkg_v);
    s.base_f = s.lkg_f;
    s.base_v = s.lkg_v;
    if (f_changed || v_changed) ESP_LOGI(TAG, "Saved last-known-good: %.0f MHz / %u mV", s.lkg_f, s.lkg_v);
}

static void start(GlobalState * g, int64_t now)
{
    PowerManagementModule * pm = &g->POWER_MANAGEMENT_MODULE;
    s.f = s.lkg_f = s.base_f = nvs_config_get_float(NVS_CONFIG_ASIC_FREQUENCY);
    s.v = s.lkg_v = s.base_v = nvs_config_get_u16(NVS_CONFIG_ASIC_VOLTAGE);
    bool was_hunt = s.init && s.hunt;
    s.fmax_cfg = nvs_config_get_u16(NVS_CONFIG_AUTOTUNE_MAX_FREQ);
    s.hunt = nvs_config_get_bool(NVS_CONFIG_AUTOTUNE_HUNT);
    s.hunt_fmax_cfg = nvs_config_get_u16(NVS_CONFIG_AUTOTUNE_HUNT_MAX_FREQ);
    s.hunt_temp_cfg = nvs_config_get_u16(NVS_CONFIG_AUTOTUNE_HUNT_TEMP);
    if (s.hunt_temp_cfg < AT_HUNT_SOFT_TEMP_MIN_C) s.hunt_temp_cfg = AT_HUNT_SOFT_TEMP_MIN_C;
    if (s.hunt_temp_cfg > AT_HUNT_SOFT_TEMP_MAX_C) s.hunt_temp_cfg = AT_HUNT_SOFT_TEMP_MAX_C;
    float fmax = s.fmax_cfg > AT_F_MAX_MHZ ? AT_F_MAX_MHZ : (float) s.fmax_cfg;
    if (s.hunt) fmax = s.hunt_fmax_cfg > AT_F_HUNT_MAX_MHZ ? AT_F_HUNT_MAX_MHZ : (float) s.hunt_fmax_cfg;
    vmap_load();
    if (was_hunt && s.f > fmax) {
        // Leaving (or lowering) hunt mode: return to the normal ceiling instead of keeping the hunt point
        uint16_t mv = vmap_get(fmax);
        s.f = s.lkg_f = fmax;
        if (mv) s.v = s.lkg_v = mv;
        persist_lkg();
        ESP_LOGI(TAG, "Hunt ceiling left: back to %.0f MHz / %u mV", s.f, s.v);
    }
    s.ceil_f = s.f > fmax ? s.f : fmax;
    if (pm->overheat_events != s.overheat_events) {
        s.ceil_f = s.f; // never climb again after an overheat recovery
    }
    bool overheat_changed = pm->overheat_events != s.overheat_events;
    s.overheat_events = pm->overheat_events;
    s.v_raises = 0;
    s.descending = !overheat_changed && !s.hunt; // undervolt search, not after an overheat; hunt climbs first (v3.1.26), the retune at the ceiling descends later
    s.desc_start_v = s.v;
    s.t_desc_us = now;
    s.last_step = AT_STEP_MHZ;
    s.init = true;
    pm->domain_balance = 1.0f;
    pm->weak_domain = -1;
    set_state(g, AUTOTUNE_SETTLING, now);
    ESP_LOGI(TAG, "Start from %.0f MHz / %u mV (ceiling %.0f MHz%s)", s.f, s.v, s.ceil_f, s.hunt ? ", block hunt mode" : "");
}

static void set_action(GlobalState * g, autotune_reason_t reason, const char * action)
{
    PowerManagementModule * pm = &g->POWER_MANAGEMENT_MODULE;
    strlcpy(pm->autotune_action, action, sizeof(pm->autotune_action));
    pm->autotune_reason_code = (uint8_t) reason;
}

static void backoff(GlobalState * g, int64_t now, const char * why)
{
    float failed = s.f;
    s.ceil_f = failed - AT_STEP_MHZ;
    if (s.ceil_f < AT_F_MIN_MHZ) s.ceil_f = AT_F_MIN_MHZ;
    if (failed <= AT_F_MIN_MHZ) {
        ESP_LOGE(TAG, "Unstable (%s) at the minimum frequency, freezing at %.0f MHz / %u mV", why, s.f, s.v);
        set_state(g, AUTOTUNE_FAULT, now);
        return;
    }
    s.f = s.lkg_f < failed ? s.lkg_f : s.ceil_f; // last validated point (a 10 MHz step may have skipped a slot)
    s.v_raises = 0;
    ESP_LOGW(TAG, "Back-off (%s): %.0f -> %.0f MHz, ceiling %.0f MHz", why, failed, s.f, s.ceil_f);
    set_state(g, AUTOTUNE_SETTLING, now);
}

// v3.1.26: keep the best point proven stable (clean windows, no soft limit hit) so it can be restored later
static void ref_update(float f, uint16_t v, float t, float vr, float p, float ghs, float jth)
{
    float rf = 0;
    unsigned rv = 0;
    char * cur = nvs_config_get_string(NVS_CONFIG_AUTOTUNE_REF);
    if (cur && cur[0]) sscanf(cur, "%f,%u", &rf, &rv);
    free(cur);
    if (!(f > rf || (f == rf && v < rv))) return;
    char buf[96];
    snprintf(buf, sizeof(buf), "%.0f,%u,%.1f,%.1f,%.1f,%.0f,%.1f,%lld", f, (unsigned) v, t, vr, p, ghs, jth, (long long) time(NULL));
    nvs_config_set_string(NVS_CONFIG_AUTOTUNE_REF, buf);
    ESP_LOGI(TAG, "Stable reference saved: %s", buf);
}

static void evaluate(GlobalState * g, int64_t now)
{
    PowerManagementModule * pm = &g->POWER_MANAGEMENT_MODULE;
    if (s.n < 30) {
        ESP_LOGW(TAG, "Window discarded (%u samples)", (unsigned) s.n);
        set_state(g, s.state, now);
        return;
    }
    float err = s.err_sum / s.n;
    float ratio = s.ratio_sum / s.n;
    float power = s.power_sum / s.n;
    float jth = pm->expected_hashrate > 0 ? power / (pm->expected_hashrate / 1000.0f) : 0;
    uint32_t comm = comm_errors() - s.comm_errors0;
    pm->autotune_error_pct = err;
    pm->autotune_jth = jth;

    float jth_max = nvs_config_get_u16(NVS_CONFIG_AUTOTUNE_MAX_JTH10) / 10.0f;
    float balance = 1.0f;
    int weak = -1;
    if (s.dom_n >= 30) {
        balance = s.dom_min_ratio_sum / s.dom_n;
        weak = 0;
        for (int d = 1; d < AT_MAX_DOMAINS; d++) {
            if (s.dom_sum[d] > 0 && s.dom_sum[d] < s.dom_sum[weak]) weak = d;
        }
        pm->domain_balance = balance;
        pm->weak_domain = (int8_t) weak;
    }
    bool thermal_rising = pm->temp_trend_c_min > AT_TREND_BLOCK && pm->temp_pred10_c > soft_temp();
    // v3.1.21: voltage-related instability (errors, ratio, domains) is handled with voltage;
    // isolated UART errors are a link issue: a few are tolerated, more trigger a frequency back-off only.
    bool volt_unstable = err > AT_ERR_HI_PCT || ratio < AT_RATIO_MIN || (s.dom_n >= 30 && balance < AT_DOMAIN_MIN);
    bool comm_unstable = comm > AT_COMM_MAX;
    bool unstable = volt_unstable || comm_unstable;
    bool soft_block = s.temp_max > soft_temp() || s.vr_max > soft_vr() || power > soft_power() || (!s.hunt && jth > jth_max) || thermal_rising;
    bool v_room = s.v_raises < AT_MAX_V_RAISES && s.v + AT_STEP_MV <= (s.base_v > v_cap() ? s.base_v : v_cap());

    const float win_f = s.f;
    const bool was_desc = s.descending;
    vmap_update(s.f, s.v, !unstable && err <= AT_DESC_ERR_PCT, volt_unstable || err > AT_ERR_OK_PCT);
    const uint16_t win_v = s.v;
    if (was_desc && s.v < s.desc_start_v && (volt_unstable || err > AT_DESC_ERR_PCT)) vfail_set(win_f, win_v);
    bool do_backoff = false;
    bool force_settle = false;
    const char * action;
    autotune_reason_t reason = AT_REASON_STABLE;
    if (!volt_unstable && comm_unstable) {
        end_descent(now);
        do_backoff = true;
        reason = AT_REASON_COMM;
        action = "UART errors -> back-off";
    } else if (unstable) {
        reason = AT_REASON_UNSTABLE;
        end_descent(now);
        if (v_room && power < soft_power() && s.temp_max < soft_temp()) {
            s.v += AT_STEP_MV;
            s.v_raises++;
            action = "unstable -> voltage +10 mV";
        } else {
            do_backoff = true;
            action = "unstable -> back-off";
        }
    } else {
        s.lkg_f = s.f;
        s.lkg_v = s.v;
        if (!s.descending && now - s.t_desc_us >= AT_RETUNE_US && s.f + AT_STEP_MHZ > s.ceil_f) {
            s.descending = true; // periodic re-tune at the ceiling: ageing and temperature move the optimum
            s.desc_start_v = s.v;
            vfail_clear(s.f); // retry the voltages that failed before: conditions may have changed
            ESP_LOGI(TAG, "Periodic voltage re-tune started at %.0f MHz / %u mV", s.f, s.v);
        }
        if (s.descending) {
            reason = AT_REASON_DESCENT;
            if (err <= AT_DESC_ERR_PCT && s.v >= AT_V_MIN_MV + AT_STEP_MV && s.v - AT_STEP_MV > vfail_get(s.f)) {
                s.v -= AT_STEP_MV;
                force_settle = true;
                action = "descent -> voltage -10 mV";
            } else {
                end_descent(now);
                if (err > AT_DESC_ERR_PCT && s.v < s.desc_start_v) {
                    s.v += AT_STEP_MV;
                    s.lkg_v = s.v;
                    force_settle = true;
                    action = "descent end -> voltage restored +10 mV";
                } else {
                    action = "descent end -> hold";
                }
            }
        } else if (err > AT_ERR_OK_PCT) {
            reason = AT_REASON_MARGINAL;
            if (!soft_block && v_room) {
                s.v += AT_STEP_MV;
                s.v_raises++;
                action = "marginal -> voltage +10 mV";
            } else {
                action = "marginal -> hold";
            }
        } else if (!soft_block && s.f + AT_STEP_MHZ <= s.ceil_f) {
            float step = (err <= AT_DESC_ERR_PCT && s.ceil_f - s.f >= AT_FAST_MARGIN_MHZ) ? AT_FAST_STEP_MHZ : AT_STEP_MHZ;
            s.f += step;
            s.last_step = step;
            s.v_raises = 0;
            uint16_t mv = vmap_get(s.f);
            if (mv) s.v = mv; // voltage already validated at this frequency
            action = step > AT_STEP_MHZ ? "stable -> frequency +10 MHz" : "stable -> frequency +5 MHz";
        } else {
            action = "stable -> hold";
        }
    }

    bool clean = !unstable && err <= AT_DESC_ERR_PCT && !soft_block && !was_desc;
    if (!clean) {
        s.ok_n = 0;
    } else if (win_f == s.ok_f && win_v == s.ok_v) {
        if (s.ok_n < 255) s.ok_n++;
    } else {
        s.ok_f = win_f;
        s.ok_v = win_v;
        s.ok_n = 1;
    }
    if (s.ok_n >= AT_REF_WINDOWS) ref_update(win_f, win_v, s.temp_max, s.vr_max, power, pm->expected_hashrate * (1.0f - err / 100.0f), jth);

    ESP_LOGI(TAG, "Window %.0f MHz/%u mV: err %.2f%% ratio %.2f P %.1fW %.1fJ/TH Tmax %.1fC VRmax %.1fC comm_err %u dom %.2f(d%d) trend %.2fC/min pred10 %.1fC => %s",
             win_f, win_v, err, ratio, power, jth, s.temp_max, s.vr_max, (unsigned) comm, balance, weak,
             pm->temp_trend_c_min, pm->temp_pred10_c, action);

    set_action(g, reason, action);
    vmap_save();
    vfail_save();

    if (do_backoff) {
        backoff(g, now, reason == AT_REASON_COMM ? "UART errors" : "errors/ratio/domains");
        return;
    }
    if (!unstable && !force_settle && s.f == s.lkg_f && s.v == s.lkg_v) {
        persist_lkg(); // no-op if NVS already holds this point
        set_state(g, AUTOTUNE_HOLD, now);
    } else {
        set_state(g, AUTOTUNE_SETTLING, now);
    }
}

static void thermal_update(PowerManagementModule * pm, float temp, int64_t now)
{
    if (s.f != s.ring_f || s.v != s.ring_v) {
        s.ring_f = s.f;
        s.ring_v = s.v;
        s.tn = 0; // a step in frequency/voltage is not an ambient drift
        s.t_tsample_us = now;
        pm->temp_trend_c_min = 0;
        pm->temp_pred10_c = temp;
    }
    if (now - s.t_tsample_us < AT_TSAMPLE_US) return;
    s.t_tsample_us = now;
    if (s.tn == AT_TBUF_N) {
        memmove(s.tbuf, s.tbuf + 1, (AT_TBUF_N - 1) * sizeof(float));
        s.tn--;
    }
    s.tbuf[s.tn++] = temp;
    if (s.tn < AT_TMIN_SAMPLES) {
        pm->temp_trend_c_min = 0;
        pm->temp_pred10_c = temp;
        return;
    }
    float a = (s.tbuf[0] + s.tbuf[1] + s.tbuf[2]) / 3.0f;
    float b = (s.tbuf[s.tn - 1] + s.tbuf[s.tn - 2] + s.tbuf[s.tn - 3]) / 3.0f;
    float minutes = (s.tn - 3) * 0.5f;
    pm->temp_trend_c_min = (b - a) / minutes;
    pm->temp_pred10_c = temp + pm->temp_trend_c_min * 10.0f;
}

static void domain_sample(GlobalState * g)
{
    int domains = g->DEVICE_CONFIG.family.asic.hash_domains;
    int asics = g->DEVICE_CONFIG.family.asic_count;
    if (domains < 2 || domains > AT_MAX_DOMAINS) return;
    double sum[AT_MAX_DOMAINS] = {0};
    for (int a = 0; a < asics; a++) {
        for (int d = 0; d < domains; d++) {
            asic_domain_measurement_t m = {0};
            if (ASIC_get_domain_measurement(g, a, d, &m) == ESP_OK) sum[d] += m.hashrate;
        }
    }
    double total = 0, mn = 1e30;
    for (int d = 0; d < domains; d++) {
        total += sum[d];
        if (sum[d] < mn) mn = sum[d];
    }
    if (total <= 0 || mn <= 0) return;
    s.dom_min_ratio_sum += mn / (total / domains);
    for (int d = 0; d < domains; d++) s.dom_sum[d] += sum[d];
    s.dom_n++;
}

bool autotune_update(GlobalState * g, bool mining_active, uint16_t * voltage_mv, float * frequency_mhz)
{
    PowerManagementModule * pm = &g->POWER_MANAGEMENT_MODULE;
    SystemModule * sys = &g->SYSTEM_MODULE;

    if (!nvs_config_get_bool(NVS_CONFIG_AUTOTUNE_ENABLED) || g->SELF_TEST_MODULE.is_active) {
        if (s.init) {
            ESP_LOGI(TAG, "Disabled");
            s.init = false;
        }
        pm->autotune_state = AUTOTUNE_OFF;
        return false;
    }

    int64_t now = esp_timer_get_time();

    if (!s.init || nvs_config_get_float(NVS_CONFIG_ASIC_FREQUENCY) != s.base_f ||
        nvs_config_get_u16(NVS_CONFIG_ASIC_VOLTAGE) != s.base_v || pm->overheat_events != s.overheat_events ||
        nvs_config_get_u16(NVS_CONFIG_AUTOTUNE_MAX_FREQ) != s.fmax_cfg ||
        nvs_config_get_bool(NVS_CONFIG_AUTOTUNE_HUNT) != s.hunt ||
        nvs_config_get_u16(NVS_CONFIG_AUTOTUNE_HUNT_MAX_FREQ) != s.hunt_fmax_cfg ||
        (s.hunt && nvs_config_get_u16(NVS_CONFIG_AUTOTUNE_HUNT_TEMP) != s.hunt_temp_cfg)) {
        start(g, now);
    }

    if (!mining_active) {
        if (s.was_active && s.state != AUTOTUNE_FAULT) {
            // ASIC restarts from NVS: make it the validated point and restart the window
            s.f = s.lkg_f;
            s.v = s.lkg_v;
            persist_lkg();
            set_state(g, AUTOTUNE_SETTLING, now);
        }
        s.was_active = false;
        *voltage_mv = s.v;
        *frequency_mhz = s.f;
        return true;
    }
    s.was_active = true;

    float temp = pm->chip_temp_avg > pm->chip_temp2_avg ? pm->chip_temp_avg : pm->chip_temp2_avg;
    bool hard = temp >= hard_temp() || pm->vr_temp >= AT_HARD_VR_TEMP_C || pm->power >= hard_power();

    thermal_update(pm, temp, now);
    bool predicted_hot = pm->temp_trend_c_min > 0.10f && pm->temp_pred10_c >= hard_temp() - 1.0f &&
                         pm->fan_perc >= 95.0f && s.state != AUTOTUNE_FAULT &&
                         (s.t_thermal_backoff_us == 0 || now - s.t_thermal_backoff_us >= AT_THERMAL_BACKOFF_GAP_US);

    if (s.state != AUTOTUNE_FAULT && hard) {
        ESP_LOGW(TAG, "Hard limit: ASIC %.1fC VR %.1fC %.1fW", temp, pm->vr_temp, pm->power);
        set_action(g, AT_REASON_HARD_LIMIT, "hard limit -> back-off");
        backoff(g, now, "hard limit");
    } else if (predicted_hot) {
        ESP_LOGW(TAG, "Thermal model: ASIC %.1fC rising %.2fC/min, predicted %.1fC in 10 min with fan at %.0f%%",
                 temp, pm->temp_trend_c_min, pm->temp_pred10_c, pm->fan_perc);
        s.t_thermal_backoff_us = now;
        pm->thermal_backoffs++;
        set_action(g, AT_REASON_THERMAL, "thermal prediction -> back-off");
        backoff(g, now, "thermal prediction");
    } else if (s.state == AUTOTUNE_SETTLING) {
        if (now - s.t_state_us >= AT_SETTLE_US) set_state(g, AUTOTUNE_MEASURING, now);
    } else if (s.state == AUTOTUNE_MEASURING || s.state == AUTOTUNE_HOLD) {
        if (now - s.t_sample_us >= AT_SAMPLE_US) {
            s.t_sample_us = now;
            if (sys->current_hashrate > 0 && pm->expected_hashrate > 0) {
                s.err_sum += sys->error_percentage;
                s.ratio_sum += sys->current_hashrate / pm->expected_hashrate;
                s.power_sum += pm->power;
                if (temp > s.temp_max) s.temp_max = temp;
                if (pm->vr_temp > s.vr_max) s.vr_max = pm->vr_temp;
                domain_sample(g);
                s.n++;
            }
        }
        if (now - s.t_state_us >= AT_WINDOW_US) evaluate(g, now);
    }

    *voltage_mv = s.v;
    *frequency_mhz = s.f;
    return true;
}



