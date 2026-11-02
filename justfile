set shell := ["nu", "--no-config-file", "-c"]

host := "tsukimi@192.168.50.232"
target := "/home/tsukimi/train"

check:
  npm run typecheck
  npm test
  npm run build

deploy: check
  ssh {{host}} mkdir -p {{target}}
  scp main.ts server.ts timer.ts workouts.ts audio.ts package.json train.service {{host}}:{{target}}/
  scp -r public {{host}}:{{target}}/
  ssh {{host}} sudo -n install -m 644 {{target}}/train.service /etc/systemd/system/train.service
  ssh {{host}} sudo -n systemctl daemon-reload
  ssh {{host}} sudo -n systemctl restart train.service
  ssh {{host}} curl --retry 5 --retry-connrefused --retry-delay 1 -fsS http://192.168.50.232:8765/workouts
