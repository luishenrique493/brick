# BRICK

PWA pessoal para anotar vendas do mês e ver o lucro quando o mês vira.

Não é um app da App Store. É um site que, no iPhone, vira um ícone na tela inicial e abre sem a barra do Safari.

## O que ele faz

- Lista as vendas do mês atual
- Guarda produto, quanto você pagou e por quanto vendeu
- Mostra vendas, custo e lucro
- Fecha o mês automaticamente quando o calendário muda
- Mostra um relatório do mês que passou
- Guarda tudo no próprio aparelho (`localStorage`)

Se os dados do Safari forem apagados, o app continua funcionando. Você só começa o cadastro de novo.

## Como rodar no computador

Não precisa de Node. Qualquer servidor estático serve.

```bash
py -3 -m http.server 5173
```

Abra [http://localhost:5173](http://localhost:5173).

## Como instalar no iPhone

1. Publique o site em HTTPS (Vercel ou GitHub Pages).
2. Abra o endereço no **Safari**.
3. Toque em **Compartilhar**.
4. Escolha **Adicionar à Tela de Início**.
5. Confirme o nome **BRICK**.

Pronto: o ícone abre como aplicativo.

## Publicar

### GitHub Pages

No repositório: **Settings → Pages → Deploy from a branch → main**.

### Vercel

Importe este repositório. É um site estático, sem build.

## Estrutura

```
index.html
css/styles.css
js/app.js
manifest.webmanifest
sw.js
icons/
```

O `manifest.webmanifest` define nome, ícone e abertura em tela cheia. O `sw.js` guarda os arquivos para o app continuar abrindo depois da primeira visita.

Notificações push do iOS ficaram de fora de propósito: o aviso de relatório aparece dentro do próprio app quando o mês vira.
