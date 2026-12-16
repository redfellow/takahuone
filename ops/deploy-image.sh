#!/bin/sh

set -eu

repository="ghcr.io/redfellow/takahuone"
dry_run=false

usage()
{
	echo "Usage: sh ops/deploy-image.sh {dev | version VERSION | image GHCR_REFERENCE} [--dry-run]" >&2
	exit 2
}

matches()
{
	case "$1" in
		*[!A-Za-z0-9._:/@-]*) return 1 ;;
	esac
	printf '%s\n' "$1" | LC_ALL=C grep -Exq "$2"
}

if [ "${1:-}" = --dry-run ]; then
	dry_run=true
	shift
fi
[ "$#" -gt 0 ] || usage
mode="$1"
shift

case "$mode" in
	dev)
		image="$repository:dev"
		;;
	version)
		[ "$#" -gt 0 ] || usage
		version="${1#v}"
		if ! matches "$version" '[0-9]+\.[0-9]+\.[0-9]+'; then
			echo "Expected a version such as 0.9.0 or v0.9.0, got: $1" >&2
			exit 2
		fi
		image="$repository:v$version"
		shift
		;;
	image)
		[ "$#" -gt 0 ] || usage
		image="$1"
		if ! matches "$image" 'ghcr\.io/[a-z0-9][a-z0-9._-]*(/[a-z0-9][a-z0-9._-]*)+(:[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}|@sha256:[a-f0-9]{64})'; then
			echo "Expected an exact ghcr.io image tag or digest, got: $image" >&2
			exit 2
		fi
		shift
		;;
	*) usage ;;
esac
if [ "${1:-}" = --dry-run ] && [ "$dry_run" = false ]; then
	dry_run=true
	shift
fi
[ "$#" -eq 0 ] || usage

CDPATH= cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
	echo "Docker is required." >&2
	exit 1
fi

unlock_registry_credentials()
{
	if ! command -v docker-credential-pass >/dev/null 2>&1; then
		return
	fi

	if [ ! -t 0 ]; then
		echo "GHCR credentials may require an interactive terminal. Run this command directly in the deployment terminal." >&2
		return
	fi

	GPG_TTY="$(tty)"
	export GPG_TTY
	gpg-connect-agent updatestartuptty /bye >/dev/null 2>&1 || true

	echo "Unlocking GHCR credentials (enter the GPG passphrase if prompted)..."
	if ! printf '%s' 'ghcr.io' | docker-credential-pass get >/dev/null; then
		echo "Could not unlock the stored GHCR credentials." >&2
		exit 1
	fi
}

compose()
{
	TAKAHUONE_IMAGE="$image" docker compose -f compose.yaml -f compose.registry.yaml "$@"
}

if [ "$dry_run" = true ]; then
	compose config
	exit
fi

compose config --quiet
echo "Deploying $image"
unlock_registry_credentials
compose pull game
compose up -d --no-build --force-recreate --wait game

container_id="$(compose ps -q game)"

if [ -z "$container_id" ]; then
	echo "The game container did not start." >&2
	exit 1
fi

echo "Running container:"
docker inspect "$container_id" --format 'image={{.Config.Image}} id={{.Image}} status={{.State.Status}} health={{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}'
