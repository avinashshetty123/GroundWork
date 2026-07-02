#!/bin/sh
set -e

echo "[Hardhat] Starting local Ethereum node..."
npx hardhat node --hostname 0.0.0.0 &
HARDHAT_PID=$!

echo "[Hardhat] Waiting for node to be ready..."
i=0
while [ $i -lt 30 ]; do
  if wget -q -O- \
    --post-data='{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
    --header='Content-Type: application/json' \
    http://localhost:8545 > /dev/null 2>&1; then
    echo "[Hardhat] Node is ready."
    break
  fi
  i=$((i + 1))
  echo "[Hardhat] Waiting... ($i/30)"
  sleep 2
done

echo "[Hardhat] Deploying contract..."
npx hardhat run scripts/deploy.js --network localhost

echo "[Hardhat] Contract deployed. Node running."
wait $HARDHAT_PID
