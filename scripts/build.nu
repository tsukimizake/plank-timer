def --wrapped checked [command: string, ...args: string] {
    ^$command ...$args
    if $env.LAST_EXIT_CODE != 0 { error make {msg: $"Command failed: ($command)"} }
}

cd ($env.FILE_PWD | path dirname)

let grammar = "node_modules/@elm-tooling/tree-sitter-elm"
let arch = (node -p process.arch | str trim)
let binary = $"($grammar)/prebuilds/darwin-($arch)/tree-sitter-elm.node"

if not ($binary | path exists) {
    mkdir ($binary | path dirname)
    mkdir elm-stuff/native
    checked cc -O2 -fPIC -std=c11 -I $"($grammar)/src" -c $"($grammar)/src/parser.c" -o elm-stuff/native/parser.o
    checked cc -O2 -fPIC -std=c11 -I $"($grammar)/src" -c $"($grammar)/src/scanner.c" -o elm-stuff/native/scanner.o
    checked c++ -O2 -fPIC -std=c++20 -shared -DNAPI_VERSION=8 -I node_modules/node-api-headers/include -I node_modules/node-addon-api $"($grammar)/bindings/node/binding.cc" elm-stuff/native/parser.o elm-stuff/native/scanner.o -undefined dynamic_lookup -o $binary
}

let generated = (./node_modules/.bin/setem --stdout src/Main.elm src/Palette.elm | complete)
if $generated.exit_code != 0 { error make {msg: $generated.stderr} }
$generated.stdout | lines | where {|line| not ($line | str starts-with "--")} | str join "\n" | save -f src/RecordSetter.elm
checked ./node_modules/.bin/elm-format src --yes
checked ./node_modules/.bin/elm make src/Main.elm --optimize --output=public/elm.js
