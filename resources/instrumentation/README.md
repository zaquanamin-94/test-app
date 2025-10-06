# Overview
Instrumentation refers to the process of adding code or tools to an application to collect and expose data about its behavior, performance, and resource usage. This data is crucial for monitoring, troubleshooting, and improving the application. By instrumenting an application, you can measure metrics like response times, error rates, memory consumption, and more. **Instrumentation helps us gain insights into the application's behavior and identify areas for optimization.**

## Components
There are many instrumentation tools and services out there and this example will utilise the following tools:

- [Prometheus](https://prometheus.io/) - A monitoring solution that collects metrics from monitored targets by scraping metrics HTTP endpoints on these targets.
  - See [Prometheus](prometheuse/README.md) for setting up a Prometheus instance on local server
- [Grafana](https://grafana.com/) - A tool for visualizing and analyzing metrics from Prometheus.
  - See [Grafana](grafana/README.md) for setting up a Grafana instance on local server