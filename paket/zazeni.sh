#!/bin/sh
cd "$(dirname "$0")" && exec node server.mjs "${1:-8080}"
