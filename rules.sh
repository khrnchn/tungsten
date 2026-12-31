#!/bin/sh
# Project rules that Blood's own linter cannot check. Each message says what to do instead.
cd "$(dirname "$0")" || exit 2
failed=0
found=$(mktemp) || exit 2
trap 'rm -f "$found"' EXIT

report() {
    [ -s "$found" ] || return 0
    printf '\n%s\n' "$1" >&2
    sed 's/^/  /' "$found" >&2
    failed=1
}

search() { git grep --untracked -InE "$@" > "$found"; [ $? -le 1 ] || exit 2; }

search '(^|[[:space:]])//.*—' -- '*.blood' ':!filament/filament_css.blood'
report 'Em dash in a comment. Use a comma or start a new sentence.'

search '—' -- '*.md' Makefile
report 'Em dash in the docs. Use a comma or start a new sentence.'

search '(^|[[:space:]])//.*(TODO|FIXME|XXX|[Ww]orkaround|[Ff]or now|[Aa]s requested)' -- '*.blood' ':!filament/filament_css.blood'
report 'Unfinished or historical comment. Finish the work, or state the lasting constraint.'

search '<script>|[[:space:]]on[a-z]+=\\?"|javascript:' -- 'filament/*.blood' ':!*_tests.blood' ':!filament/filament_css.blood'
report 'Inline script. The Content-Security-Policy blocks it without an error on the page. Add a data attribute and handle it in filament/script.blood.'

# A syntax error stops the whole script in the browser, and no test in Blood notices.
if command -v node > /dev/null; then
    perl -0777 -ne 'print $1 while /r#"(.*?)"#/sg' filament/script.blood filament/live_script.blood | node --check - 2> "$found"
    report 'The browser script does not parse. Fix filament/script.blood or filament/live_script.blood. Line numbers count from the start of the script.'
fi

# File names only, so a leaked key is not printed again.
git grep --untracked -IlE 'AIza[0-9A-Za-z_-]{35}|sk-[A-Za-z0-9_-]{32,}|gh[pousr]_[A-Za-z0-9]{36}|-----BEGIN [A-Z ]*PRIVATE KEY' > "$found"
[ $? -le 1 ] || exit 2
report 'This looks like a real key. Remove it, read it from the environment, and replace the key if it was ever pushed.'

if git rev-parse -q --verify origin/main > /dev/null; then
    git log --no-merges --format='%h %s' origin/main..HEAD |
        grep -vE '^[0-9a-f]+ (feat|fix|perf|refactor|docs|test|build|ci|chore|style|revert)(\([a-z0-9-]+\))?!?: [^A-Z ].{0,70}[^.]$' > "$found"
    report 'Commit subject is not a Conventional Commit. Write "type(scope): lowercase imperative", under 72 characters, with no full stop.'

    git log --format='%h %B' origin/main..HEAD | grep -iE 'co-authored-by|generated with|—' > "$found"
    report 'Commit message has an attribution line or an em dash. Remove it.'
fi

[ $failed = 0 ] && echo 'ok: rules'
exit $failed
