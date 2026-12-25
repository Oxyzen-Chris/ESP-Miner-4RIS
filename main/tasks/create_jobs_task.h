#ifndef CREATE_JOBS_TASK_H_
#define CREATE_JOBS_TASK_H_

#include <stdint.h>

void create_jobs_task(void *pvParameters);
void job_timing_get(uint32_t * clean_latency_us, uint32_t * build_avg_us, uint32_t * send_avg_us);

#endif