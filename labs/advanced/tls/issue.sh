#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
umask 077
mkdir -p pki
if [[ ! -s pki/ca.crt ]]; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 7 -sha256 -subj '/CN=ATL laboratory CA' \
    -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign' \
    -keyout pki/ca.key -out pki/ca.crt
fi
case "${1:-}" in
  v1) atl_domain=edge.lab; atl_serial=101 ;;
  wrong) atl_domain=wrong.lab; atl_serial=102 ;;
  v2) atl_domain=edge.lab; atl_serial=103 ;;
  *) echo "usage: $0 v1|wrong|v2" >&2; exit 2 ;;
esac
openssl req -new -newkey rsa:2048 -nodes -subj "/CN=$atl_domain" -keyout "pki/$1.key" -out "pki/$1.csr"
printf 'subjectAltName=DNS:%s\nextendedKeyUsage=serverAuth\n' "$atl_domain" > "pki/$1.ext"
openssl x509 -req -in "pki/$1.csr" -CA pki/ca.crt -CAkey pki/ca.key -set_serial "$atl_serial" \
  -days 2 -sha256 -extfile "pki/$1.ext" -out "pki/$1.crt"
openssl x509 -in "pki/$1.crt" -noout -serial -dates -ext subjectAltName
