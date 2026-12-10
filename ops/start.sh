#!/bin/sh
# Start the whole local stack: PostgreSQL, Redis, Ollama, the THANATOS server and, if installed, Prometheus and Grafana.
#   sh ops/start.sh          stop everything with: sh ops/start.sh stop
cd "$(dirname "$0")/.." || exit 1
D="$PWD/.data"; mkdir -p "$D/redis" "$D/prom" "$D/grafana"
if [ "$1" = stop ]; then
  for n in server prometheus grafana; do [ -f "$D/$n.pid" ] && kill "$(cat "$D/$n.pid")" 2>/dev/null; rm -f "$D/$n.pid"; done
  redis-cli -p 6380 shutdown nosave 2>/dev/null; pg_ctl -D "$D/pg" stop 2>/dev/null; exit 0
fi
[ -d "$D/pg" ] || initdb -D "$D/pg" -U thanatos --auth=trust >/dev/null
pg_ctl -D "$D/pg" status >/dev/null || pg_ctl -D "$D/pg" -o "-p 5433 -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" -l "$D/pg.log" -w start >/dev/null
createdb -h 127.0.0.1 -p 5433 -U thanatos thanatos 2>/dev/null
redis-cli -p 6380 ping >/dev/null 2>&1 || redis-server --port 6380 --bind 127.0.0.1 --daemonize yes --dir "$D/redis" --save "" >/dev/null
curl -s -m 2 http://127.0.0.1:11434/api/tags >/dev/null || { nohup ollama serve >"$D/ollama.log" 2>&1 & sleep 2; }
[ -d lab-ui/dist ] || (cd lab-ui && npm run build)
curl -s -m 2 http://127.0.0.1:8008/api/status >/dev/null || { nohup .venv/bin/python -m packages.stack.server >"$D/server.log" 2>&1 & echo $! >"$D/server.pid"; }
if command -v prometheus >/dev/null && ! curl -s -m 2 http://127.0.0.1:9090/-/ready >/dev/null; then
  nohup prometheus --config.file=ops/prometheus.yml --storage.tsdb.path="$D/prom" --web.listen-address=127.0.0.1:9090 >"$D/prometheus.log" 2>&1 & echo $! >"$D/prometheus.pid"
fi
if command -v grafana >/dev/null && ! curl -s -m 2 http://127.0.0.1:3000/api/health >/dev/null; then
  GF_SERVER_HTTP_ADDR=127.0.0.1 GF_PATHS_DATA="$D/grafana" GF_PATHS_LOGS="$D/grafana/logs" GF_PATHS_PROVISIONING="$PWD/ops/grafana/provisioning" \
  GF_AUTH_ANONYMOUS_ENABLED=true GF_ANALYTICS_REPORTING_ENABLED=false PROMETHEUS_URL=http://127.0.0.1:9090 DASHBOARD_DIR="$PWD/ops/grafana/dashboards" \
  nohup grafana server --homepath "$(brew --prefix grafana)/share/grafana" >"$D/grafana.log" 2>&1 & echo $! >"$D/grafana.pid"
fi
echo "demo      http://127.0.0.1:8008/demo.html"
echo "grafana   http://127.0.0.1:3000/d/thanatos   prometheus http://127.0.0.1:9090"
