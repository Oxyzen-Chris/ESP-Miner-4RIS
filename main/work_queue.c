#include "work_queue.h"
#include "esp_log.h"
#include <stdlib.h>
#include <time.h>
#include <errno.h>

void queue_init(work_queue *queue)
{
    queue->head = 0;
    queue->tail = 0;
    queue->count = 0;
    queue->free_fn = NULL;
    for (int i = 0; i < QUEUE_SIZE; i++) {
        queue->item_free_fn[i] = NULL;
    }
    pthread_mutex_init(&queue->lock, NULL);
    pthread_cond_init(&queue->not_empty, NULL);
    pthread_cond_init(&queue->not_full, NULL);
}

void queue_enqueue(work_queue *queue, void *new_work)
{
    pthread_mutex_lock(&queue->lock);

    while (queue->count == QUEUE_SIZE)
    {
        pthread_cond_wait(&queue->not_full, &queue->lock);
    }

    queue->buffer[queue->tail] = new_work;
    queue->item_free_fn[queue->tail] = queue->free_fn;
    queue->tail = (queue->tail + 1) % QUEUE_SIZE;
    queue->count++;

    pthread_cond_signal(&queue->not_empty);
    pthread_mutex_unlock(&queue->lock);
}

void *queue_dequeue(work_queue *queue)
{
    pthread_mutex_lock(&queue->lock);

    while (queue->count == 0)
    {
        pthread_cond_wait(&queue->not_empty, &queue->lock);
    }

    void *next_work = queue->buffer[queue->head];
    queue->head = (queue->head + 1) % QUEUE_SIZE;
    queue->count--;

    pthread_cond_signal(&queue->not_full);
    pthread_mutex_unlock(&queue->lock);

    return next_work;
}

void *queue_dequeue_timeout(work_queue *queue, int timeout_ms)
{
    return queue_dequeue_timeout_fn(queue, timeout_ms, NULL);
}

void *queue_dequeue_timeout_fn(work_queue *queue, int timeout_ms, queue_free_fn_t *free_fn_out)
{
    // A negative timeout (caller subtracted more elapsed time than the interval) would
    // produce an invalid timespec and make pthread_cond_timedwait fail with EINVAL
    // instead of ETIMEDOUT, spinning the caller. Treat it as "poll once".
    if (timeout_ms < 0) {
        timeout_ms = 0;
    }

    // Absolute deadline computed once: recomputing it after a spurious wake-up would
    // silently extend the total wait.
    struct timespec timeout_time;
    clock_gettime(CLOCK_REALTIME, &timeout_time);
    timeout_time.tv_sec += timeout_ms / 1000;
    timeout_time.tv_nsec += (long)(timeout_ms % 1000) * 1000000L;
    if (timeout_time.tv_nsec >= 1000000000L) {
        timeout_time.tv_sec += 1;
        timeout_time.tv_nsec -= 1000000000L;
    }

    pthread_mutex_lock(&queue->lock);

    while (queue->count == 0)
    {
        int result = pthread_cond_timedwait(&queue->not_empty, &queue->lock, &timeout_time);
        if (result != 0 && queue->count == 0) {
            // ETIMEDOUT (or any other failure): give up instead of busy-looping
            pthread_mutex_unlock(&queue->lock);
            return NULL;
        }
    }

    void *next_work = queue->buffer[queue->head];
    if (free_fn_out) {
        *free_fn_out = queue->item_free_fn[queue->head];
    }
    queue->head = (queue->head + 1) % QUEUE_SIZE;
    queue->count--;

    pthread_cond_signal(&queue->not_full);
    pthread_mutex_unlock(&queue->lock);

    return next_work;
}

void queue_clear(work_queue *queue)
{
    pthread_mutex_lock(&queue->lock);

    while (queue->count > 0)
    {
        void *next_work = queue->buffer[queue->head];
        if (queue->item_free_fn[queue->head]) {
            queue->item_free_fn[queue->head](next_work);
        } else {
            free(next_work);
        }
        queue->head = (queue->head + 1) % QUEUE_SIZE;
        queue->count--;
    }

    pthread_cond_signal(&queue->not_full);
    pthread_mutex_unlock(&queue->lock);
}
