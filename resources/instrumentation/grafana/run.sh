# Pull the Grafana image
docker pull grafana/grafana-oss:latest

# Run Grafana container on target port
docker run --rm --name grafana_local --publish 9292:3000 --detach grafana/grafana-oss:latest