# Toolchains do gate de exemplos de linguagem. Versões fixas: mudar qualquer uma é decisão
# consciente (o expectedOutput pode depender dela). Só linux/amd64.

# JDK: Temurin 25, fixado por digest; só o diretório do JDK é copiado (build autocontido).
FROM eclipse-temurin:25.0.5.1_2-jdk-noble@sha256:e1a6ad3d4280bd8c0e501c240b51c85534caf2322a2ae9156fc64ed263f3892f AS jdk

# Base: Python oficial 3.14 sobre Debian 13 (trixie), fixada por digest.
FROM python:3.14.11-slim-trixie@sha256:03d49e06b761277805c529646a538515c22d7b1e2240fc62b704b0e027a2ae2e

# Versão exata do apt. Se o Debian substituir no mirror, o build falha:
# atualize aqui de propósito e rode ./selftest.sh e ./check.sh.
ARG GCC_VERSION=14.2.0-19
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
        gcc-14="${GCC_VERSION}" libc6-dev xz-utils curl ca-certificates \
 && ln -s /usr/bin/gcc-14 /usr/local/bin/gcc \
 && ln -s /usr/bin/gcc-14 /usr/local/bin/cc \
 && rm -rf /var/lib/apt/lists/*

ENV JAVA_HOME=/opt/java/openjdk
COPY --from=jdk /opt/java/openjdk /opt/java/openjdk
ENV PATH="${JAVA_HOME}/bin:${PATH}"

# Node do tarball oficial (ICU completo: Intl.Segmenter etc.), conferido por SHA256.
# Node 24 remove tipos de .ts sem flag (type stripping): "node main.ts" roda o que o tsc verificou.
ARG NODE_VERSION=24.24.0
ARG NODE_SHA256=e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
RUN curl -fsSLo /tmp/node.tar.xz "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" \
 && echo "${NODE_SHA256}  /tmp/node.tar.xz" | sha256sum -c - \
 && tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1 --exclude='*.md' --exclude=LICENSE \
 && rm /tmp/node.tar.xz

# TypeScript só para checagem (tsc --strict --noEmit); a execução é do Node.
ARG TYPESCRIPT_VERSION=7.0.2
ARG TYPES_NODE_VERSION=24.19.5
RUN mkdir -p /opt/ts && cd /opt/ts \
 && npm init -y >/dev/null \
 && npm install --no-audit --no-fund --save-exact "typescript@${TYPESCRIPT_VERSION}" "@types/node@${TYPES_NODE_VERSION}" \
 && ln -s /opt/ts/node_modules/.bin/tsc /usr/local/bin/tsc \
 && npm cache clean --force

# PyYAML só para o runner ler o conteúdo.
ARG PYYAML_VERSION=6.0.3
RUN pip install --no-cache-dir --root-user-action=ignore "pyyaml==${PYYAML_VERSION}"

COPY runner.py /gate/runner.py

# Roda sem root; o check.sh também passa --user, --read-only e --network none.
USER 65534:65534
ENV HOME=/tmp TMPDIR=/tmp PYTHONDONTWRITEBYTECODE=1 NODE_NO_WARNINGS=1
WORKDIR /work
