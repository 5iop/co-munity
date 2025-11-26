/**
 * Health check endpoint for Docker and monitoring
 *
 * Returns a simple status response to verify the service is running
 */
export default defineEventHandler(() => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'co-munity'
  }
})
