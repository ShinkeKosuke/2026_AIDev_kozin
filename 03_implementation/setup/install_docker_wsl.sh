#!/usr/bin/env bash
# WSL の Ubuntu に Docker Engine（＋ Docker Compose）を入れるスクリプト。
# 使い方（WSL のターミナルで）：bash tools/setup/install_docker_wsl.sh
# 途中で sudo のパスワードを聞かれます。
set -euo pipefail

CODENAME="$(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")"
ARCH="$(dpkg --print-architecture)"
echo "Ubuntu のコード名: ${CODENAME} / CPU: ${ARCH}"

sudo apt-get update
sudo apt-get install -y ca-certificates curl

if curl -fsSI "https://download.docker.com/linux/ubuntu/dists/${CODENAME}/Release" >/dev/null 2>&1; then
  echo "Docker 公式のリポジトリから入れます"
  sudo install -m 0755 -d /etc/apt/keyrings
  sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  sudo chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${CODENAME} stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
else
  echo "Docker 公式のリポジトリがこの Ubuntu（${CODENAME}）にまだ対応していないため、Ubuntu の標準パッケージから入れます"
  sudo apt-get install -y docker.io docker-compose-v2 docker-buildx
fi

# sudo なしで docker を使えるようにする
sudo usermod -aG docker "$USER"
sudo systemctl enable --now docker

echo
sudo docker --version
sudo docker compose version
echo
echo "完了しました。sudo なしで docker を使うには、いったん WSL を開き直してください"
echo "（Windows の PowerShell で 'wsl --shutdown' を実行してから、もう一度 WSL を開く）。"
