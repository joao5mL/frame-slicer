# 🎞️ Frame Slicer

Extrator de frames de vídeo que roda **100% no navegador**: você coloca o vídeo, escolhe o espaço entre os frames em **minutos, segundos ou milissegundos**, e baixa as imagens em JPG ou PNG — uma a uma ou todas juntas em um ZIP.

Nenhum vídeo é enviado para servidor algum. Tudo acontece no seu aparelho.

## Como usar

1. Abra o `index.html` no navegador (ou a página publicada do projeto).
2. Arraste um vídeo para a área indicada, ou clique em **Escolher vídeo**.
3. Defina o **espaço entre frames**: por exemplo, `1` segundo, `2` minutos ou `250` milissegundos.
4. Se quiser, ajuste o trecho com **Começar em** e **Terminar em** (em segundos).
5. Clique em **Extrair frames** e acompanhe o progresso.
6. Baixe cada frame separadamente ou clique em **Baixar todos (.zip)**.

Os arquivos são nomeados com o instante do frame, por exemplo `frame-0007-00h01m30s500.jpg` (1 minuto, 30 segundos e 500 milissegundos).

## Recursos

- Intervalo em minutos, segundos ou milissegundos, com valores decimais.
- Recorte de trecho (início e fim em segundos).
- Saída em JPG (com qualidade ajustável) ou PNG, sempre na resolução original do vídeo.
- Estimativa de quantos frames serão gerados antes de extrair.
- Limite de segurança de 2.000 frames por extração, com botão de cancelar.
- Download individual ou em ZIP.

## Estrutura do projeto

| Arquivo | O que faz |
| --- | --- |
| `index.html` | A página do extrator |
| `style.css` | O visual da página |
| `app.js` | A lógica da interface e da extração (seek + canvas) |
| `interval.js` | O cálculo dos instantes de extração (testável) |
| `tests/interval.test.js` | Testes do cálculo de intervalos |

## Testes

Requer Node.js 18 ou mais novo:

```bash
node --test tests/*.test.js
```

## Limitações

- A precisão do instante depende do navegador e do vídeo: navegadores buscam o frame mais próximo do tempo pedido, então intervalos de poucos milissegundos podem repetir o mesmo frame em vídeos com taxa de quadros baixa.
- Formatos de vídeo suportados são os que o seu navegador consegue reproduzir (geralmente MP4/WebM).

## Licença

MIT — use, copie e modifique à vontade.
