#ifndef HISTORY_STORE_H_
#define HISTORY_STORE_H_

#include <stdbool.h>
#include <stdint.h>
#include "esp_http_server.h"

typedef struct GlobalState GlobalState;

typedef enum {
    HISTORY_RANGE_24H = 0, // 1-minute averages, 1440 points
    HISTORY_RANGE_7D = 1,  // 10-minute averages, 1008 points
} history_range_t;

// Long-term history (RAM only, lost on reboot). Fed once per second.
void history_store_sample(GlobalState * GLOBAL_STATE);

// Stream the selected tier as JSON with chunked encoding (no large allocation).
esp_err_t history_store_send_json(httpd_req_t * req, history_range_t range);

#endif
