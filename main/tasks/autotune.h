#ifndef AUTOTUNE_H_
#define AUTOTUNE_H_

#include <stdbool.h>
#include <stdint.h>

typedef struct GlobalState GlobalState;

typedef enum {
    AUTOTUNE_OFF = 0,
    AUTOTUNE_SETTLING,   // waiting for hashrate/errors to stabilise after a change
    AUTOTUNE_MEASURING,  // averaging a measurement window
    AUTOTUNE_HOLD,       // best stable point found, monitoring only
    AUTOTUNE_FAULT,      // unstable even at the lowest bounds, values frozen
} autotune_state_t;

// Reason of the last autotune decision (exposed as autotuneReasonCode)
typedef enum {
    AT_REASON_NONE = 0,
    AT_REASON_STABLE = 1,        // stable window: climb or hold
    AT_REASON_MARGINAL = 2,      // errors between OK and HI thresholds
    AT_REASON_UNSTABLE = 3,      // high errors, low hashrate ratio or domain imbalance
    AT_REASON_COMM = 4,          // UART CRC/preamble/length errors above threshold
    AT_REASON_HARD_LIMIT = 5,    // temperature/power hard limit
    AT_REASON_THERMAL = 6,       // thermal model prediction
    AT_REASON_DESCENT = 7,       // undervolt search
} autotune_reason_t;

/*
 * Bounded frequency/voltage tuner. Called from the power management loop.
 * When autotune is enabled in NVS ("autotune"), it overrides the target
 * voltage/frequency (the NVS values act as the starting point and as the
 * persisted last-known-good). Returns true if the targets were overridden.
 */
bool autotune_update(GlobalState * GLOBAL_STATE, bool mining_active, uint16_t * voltage_mv, float * frequency_mhz);

#endif
