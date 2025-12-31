/**
 * Datadog APM Tracer Initialization
 *
 * This MUST be imported before any other modules to ensure
 * all HTTP requests and operations are instrumented.
 */

import tracer from 'dd-trace';

// Initialize Datadog tracer
tracer.init({
  service: process.env.DD_SERVICE || 'agentops-copilot',
  env: process.env.DD_ENV || 'development',
  version: process.env.DD_VERSION || '1.0.0',

  // Agent configuration
  hostname: process.env.DD_AGENT_HOST || 'localhost',
  port: process.env.DD_TRACE_AGENT_PORT || '8126',

  // APM settings
  runtimeMetrics: true, // Enable runtime metrics (CPU, memory, etc.)
  profiling: true, // Enable continuous profiling

  // Logging
  logInjection: true, // Inject trace IDs into logs

  // Sampling
  sampleRate: parseFloat(process.env.DD_TRACE_SAMPLE_RATE || '1.0'),

  // Tags
  tags: {
    'env': process.env.DD_ENV || 'development',
    'component': 'agentops-backend',
    'team': 'ai-platform'
  },

  // Plugin configuration
  plugins: true, // Auto-instrument supported libraries
});

console.log('✅ Datadog APM tracer initialized');
console.log(`   Service: ${process.env.DD_SERVICE || 'agentops-copilot'}`);
console.log(`   Environment: ${process.env.DD_ENV || 'development'}`);
console.log(`   Agent: ${process.env.DD_AGENT_HOST || 'localhost'}:${process.env.DD_TRACE_AGENT_PORT || '8126'}`);

export default tracer;
