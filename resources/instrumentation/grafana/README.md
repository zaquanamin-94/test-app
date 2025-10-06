# Overview

Grafana is an open-source platform for visualizing and analyzing metrics. It supports a wide range of data sources, including Prometheus, InfluxDB, and Graphite.

## Running Grafana

### Running Grafana as a Docker Container
The sample [run.sh](run.sh) script can be used to run Prometheus as a Docker container. 

```
sh run.sh
```

### Accessing Grafana UI
Once Grafana is running, you can access the Grafana UI by navigating to `http://localhost:3000`. Refer to the [run.sh](run.sh) for the target port number


#### Connecting Prometheus to Grafana
To connect Prometheus to Grafana, follow these steps:

1. In the Grafana UI, navigate to the **Configuration** section.
2. Click on **Data Sources**.
3. Click on **Add data source**.
4. Select **Prometheus** as the data source type.
5. Enter the Prometheus server URL (e.g., `http://localhost:9090`) in the **URL** field.
6. Click **Save & Test** to save the data source configuration.

Once the data source is configured, you can create dashboards and visualizations to monitor your metrics.

#### Creating a Dashboard on Grafana
To create a dashboard on Grafana, follow these steps:

1. In the Grafana UI, navigate to the **Dashboard** section.
2. Click on **Create**.
3. Select **Add Query** to add a new query to the dashboard.
4. Select the data source (Prometheus) and enter the query to retrieve the desired metrics.
5. Click **Add Panel** to add the query result to the dashboard.
6. Customize the panel by selecting the visualization type (e.g., graph, table, heatmap) and configuring the options.
7. Click **Apply** to save the changes.
