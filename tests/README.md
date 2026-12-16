# Checks

`tools/verify_crc.py` recomputes every CRC number shown on the CRC practical page with an
independent modulo-2 division, then cross-checks the page's JavaScript and the C program on
300+ random inputs.

```
python3 tools/verify_crc.py
```

It needs `node` and `gcc` on the path (both are in the Codespaces container).
