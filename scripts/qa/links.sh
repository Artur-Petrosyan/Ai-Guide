#!/usr/bin/env bash
# Every external link in the lessons and in src/features/lessons/model/data/sources.js: HTTP status, final address after redirects,
# and whether a #fragment exists in the page. Run from the project root: bash scripts/qa/links.sh
set -u
TMP="${TMPDIR:-/tmp}/ag-links"; mkdir -p "$TMP"
{ grep -ohE "\]\((https?://[^) ]+)\)" src/content/lessons/*/*.mdx | sed -E 's/^\]\((.*)\)$/\1/'
  grep -ohE '"href": "https?://[^"]+"' src/content/lessons/*/blocks.json | sed -E 's/"href": "(.*)"/\1/'
  grep -ohE 'https?://[^"`'"'"' )]+' src/features/lessons/model/data/sources.js; } | sort -u > "$TMP/urls.txt"
echo "$(wc -l < "$TMP/urls.txt") links"
while read -r u; do
  r=$(curl -sL --max-time 25 -o "$TMP/page.html" -w "%{http_code} %{url_effective}" -A "Mozilla/5.0 (compatible; link-check)" "$u")
  code=${r%% *}; final=${r#* }; frag=""; [[ "$u" == *"#"* ]] && frag="${u#*#}"
  note=""
  [ "$code" != "200" ] && note="HTTP $code"
  [ "${u%%#*}" != "${final%%#*}" ] && note="$note redirects to ${final%%#*}"
  [ -n "$frag" ] && ! grep -q "id=\"$frag\"" "$TMP/page.html" && note="$note no #$frag"
  [ -n "$note" ] && echo "$u:$note"
done < "$TMP/urls.txt"
echo done
