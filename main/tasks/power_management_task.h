#ifndef POWER_MANAGEMENT_TASK_H_
#define POWER_MANAGEMENT_TASK_H_

typedef struct GlobalState GlobalState;

typedef struct
{
    float fan_perc;
    uint16_t fan_rpm;
    uint16_t fan2_rpm;
    float chip_temp_avg;
    float chip_temp2_avg;
    float vr_temp;
    float voltage;
    float frequency_value;
    float actual_frequency;    
    float expected_hashrate;
    float power;
    float current;
    float core_voltage;
    uint8_t autotune_state;
    float autotune_error_pct;
    float autotune_jth;
    float fan_setpoint_eff;
    uint32_t overheat_events;
    float temp_trend_c_min;   // v3.1.11 (piste 8): ASIC temperature slope over ~6-10 min
    float temp_pred10_c;      // predicted ASIC temperature 10 min ahead
    float domain_balance;     // v3.1.11 (piste 7): weakest hash domain / mean domain (1.0 = balanced)
    int8_t weak_domain;       // index of the weakest hash domain, -1 = unknown
    uint32_t thermal_backoffs; // anticipated back-offs triggered by the thermal model
    char autotune_action[48];    // last autotune decision (human readable)
    uint8_t autotune_reason_code; // autotune_reason_t
} PowerManagementModule;

void POWER_MANAGEMENT_init_frequency(GlobalState * GLOBAL_STATE);

void POWER_MANAGEMENT_task(void * pvParameters);

#endif
