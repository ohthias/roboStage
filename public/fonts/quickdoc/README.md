# Fontes do QuickDoc

Roboto (Regular, Bold, Black, Black Italic) e Roboto Mono (Bold), do Google Fonts,
reduzidas ao Latin-1 (`pyftsubset --unicodes="U+0020-007E,U+00A0-00FF"`).

- O PDF do QuickDoc (jsPDF) embute estas fontes para ter a mesma tipografia da Stage UI.
- `quickdoc.css` usa a Roboto Mono via `@font-face` na folha, para a pré-visualização e
  a impressão baterem com o PDF.

Licença: SIL Open Font License 1.1 (`OFL.txt`).
