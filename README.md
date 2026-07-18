# json-mode-check

`json-mode-check` checks JSONL model output line by line and reports the first byte that breaks strict JSON. It is useful for nginx log exports and small evaluation dumps where one bad record should not hide the rest.

Run it against a file:

```sh
node --experimental-strip-types src/jmode.ts out.jsonl
```

Add `--fix-newlines` to escape raw line breaks inside string values before checking. Run the test suite with `npm test`.
