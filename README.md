# Frame Slicer

Extrator de frames de vídeo que roda **100% no navegador**: você coloca o vídeo, escolhe o intervalo entre os frames e baixa as imagens em JPG ou PNG — uma a uma, todas em um ZIP, ou como um GIF animado.

Nenhum vídeo é enviado para servidor algum. Tudo acontece no seu aparelho.

## Como usar

1. Abra o `index.html` no navegador (ou a página publicada do projeto).
2. Arraste um vídeo para a área indicada, ou toque em **Escolher vídeo**.
3. Ajuste só três coisas:
   - **Intervalo**: de quanto em quanto tempo um frame é capturado (0,25s, 0,5s, 1s, 2s, 5s, 10s, 30s, 1min ou **Personalizado**, onde você digita o valor em milissegundos, segundos ou minutos).
   - **Formato**: JPG ou PNG.
   - **Qualidade**: Baixa, Média ou Alta.
4. Toque em **Continuar** e acompanhe a barra de progresso.
5. Baixe cada frame separadamente, todos juntos em **Baixar ZIP**, ou gere um **GIF animado** com os frames.

Os arquivos são nomeados com o instante do frame, por exemplo `frame-0007-00h01m30s500.jpg` (1 minuto, 30 segundos e 500 milissegundos).

## Recursos

- Intervalo simples por lista (0,25s até 1min) ou personalizado em milissegundos, segundos ou minutos.
- Saída em JPG ou PNG, sempre na resolução original do vídeo.
- Qualidade em três níveis: Baixa, Média e Alta.
- Estimativa de quantos frames serão gerados antes de extrair.
- Limite de segurança de 2.000 frames por extração, com botão de cancelar.
- Download individual, em ZIP ou como GIF animado (codificador de GIF em JavaScript puro, sem biblioteca externa).
- Tema de Natal com neve animada de fundo.

## Estrutura do projeto

| Arquivo | O que faz |
| --- | --- |
| `index.html` | A página do extrator |
| `style.css` | O visual da página (tema de Natal) |
| `app.js` | A lógica da interface e da extração (seek + canvas) |
| `interval.js` | O cálculo dos instantes de extração (testável) |
| `gif.js` | O codificador de GIF animado (testável) |
| `tests/` | Testes do cálculo de intervalos e do codificador de GIF |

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
