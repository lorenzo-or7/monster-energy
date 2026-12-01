# Monster Energy — OR7 DEV Concept

Experiência visual independente e **não oficial**, desenvolvida como demonstração de front-end. Sem associação, patrocínio ou aprovação da Monster Energy. Marcas e embalagens pertencem aos respectivos titulares.

## Demonstração
https://lorenzo-or7.github.io/monster-energy/

## Tecnologias
HTML, CSS, JavaScript (ES modules), Three.js e GSAP vendorizados. Deploy estático via GitHub Actions — sem npm ou build.

## Publicação
1. Crie o repositório público `monster-energy` no GitHub, sem README inicial.
2. Extraia este pacote e rode os comandos de `COMANDOS-POWERSHELL.txt` na pasta.
3. Em **Settings → Pages → Build and deployment**, escolha **GitHub Actions**.
4. Veja o deploy em **Actions**.

## Local
Rode com servidor HTTP, não abra com `file://`. Exemplo: `python -m http.server 4173`; acesse `http://localhost:4173/`.

## Recursos
- 5 sabores, transição, navegação e modo 3D via WebGL.
- Modo alternativo 2D: `?mode=2d`.
- Movimento reduzido: `?motion=reduce`.
- Autoplay desativado: `?autoplay=0`.

## Créditos e licenças
`vendor/three/LICENSE`: MIT. GSAP: consulte `vendor/gsap/README.md` e os termos oficiais de licenciamento. Fontes e fotografias, marcas e identidades de terceiros permanecem sob seus respectivos direitos.

Arquivos de trabalho (`assets/source`, `tools`) foram removidos deste pacote de publicação; imagens finais, fontes, JS, CSS e bibliotecas usadas pelo site foram preservadas.
