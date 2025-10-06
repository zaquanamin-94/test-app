# Pull the Prometheus image
docker pull prom/prometheus

# Run the Prometheus container on target port and map configuration file to the container
docker run -d -p 9191:9090 --name prometheus_local -v $PWD/prometheus.yml:/etc/prometheus/prometheus.yml prom/prometheus 