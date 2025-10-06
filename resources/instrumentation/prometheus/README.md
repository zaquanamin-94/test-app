# Overview

Prometheus is an open-source monitoring and alerting toolkit designed for reliability and scalability. It collects metrics from configured targets at specified intervals, evaluates rule expressions, displays results, and triggers alerts if predefined conditions are met.

## Running Prometheus

### Prometheus Configuration
A sample Prometheus configuration is provided at [prometheus.yml](prometheus.yml)

### Running Prometheus as a Docker Container
The sample [run.sh](run.sh) script can be used to run Prometheus as a Docker container. 

```
sh run.sh
```

### Accessing Prometheus UI
Once Prometheus is running, you can access the Prometheus UI by navigating to `http://localhost:9090`. Refer to the [run.sh](run.sh) for the target port number


#### Checking Targets Health
You can check the health of the targets by navigating to `http://localhost:9090/targets`. The target status should be `UP` if the targets are reachable.

### Monitoring Metrics
Prometheus collects metrics from configured targets. The metrics can be viewed in the Prometheus UI by navigating to `http://localhost:9090/graph`. You can use the [PromQL (Prometheus Query Language)](https://prometheus.io/docs/prometheus/latest/querying/basics/) to query the metrics.
