# Frame Slicer

Extrator de frames de vídeo que roda **100% no navegador**: você coloca o vídeo, escolhe o intervalo entre os frames e baixa as imagens em JPG ou PNG — uma a uma ou todas em um ZIP.

Nenhum vídeo é enviado para servidor algum. Tudo acontece no seu aparelho.

## Como usar

1. Abra o `index.html` no navegador (ou a página publicada do projeto).
2. Arraste um vídeo para a área indicada, ou toque em **Escolher vídeo**.
3. Ajuste só três coisas:
   - **Intervalo**: de quanto em quanto tempo um frame é capturado (0,25s, 0,5s, 1s, 2s, 3s, 5s, 10s, 30s, 1min, 2min ou 5min).
   - **Formato**: JPG ou PNG.
   - **Qualidade**: Baixa, Média ou Alta.
4. Toque em **Continuar** e acompanhe a barra de progresso.
5. Baixe cada frame separadamente ou todos juntos em **Baixar ZIP**. Se pausar a extração, use **Continuar extração** para seguir de onde parou.

Os arquivos são nomeados com o instante do frame, por exemplo `frame-0007-00h01m30s500.jpg` (1 minuto, 30 segundos e 500 milissegundos).

## Recursos

- Intervalo simples por lista: 0,25s, 0,5s, 1s, 2s, 3s, 5s, 10s, 30s, 1min, 2min ou 5min.
- Saída em JPG ou PNG, sempre na resolução original do vídeo.
- Qualidade em três níveis: Baixa, Média e Alta.
- Estimativa de quantos frames serão gerados antes de extrair.
- Limite de segurança de 2.000 frames por extração, com pausar e continuar de onde parou.
- Download individual ou em ZIP.
- Galeria de frames dentro de um quadro rolável, para a página não crescer sem fim. Se você estiver no fim do quadro durante a extração, ele acompanha os frames novos sozinho.
- Se você sair da página no meio da extração, ela pausa automaticamente e continua de onde parou quando você voltar.
- Tema vermelho AMOLED (preto puro) com neve discreta de fundo.

## Estrutura do projeto

| Arquivo | O que faz |
| --- | --- |
| `index.html` | A página do extrator (arquivo único: visual e lógica embutidos, para nunca misturar versões em cache) |
| `style.css` | O visual da página (tema vermelho AMOLED) |
| `app.js` | A lógica da interface e da extração (seek + canvas) |
| `interval.js` | O cálculo dos instantes de extração (testável) |
| `tests/` | Testes do cálculo de intervalos |

## Testes

Requer Node.js 18 ou mais novo:

```bash
node --test tests/*.test.js
```

## Limitações

- A precisão do instante depende do navegador e do vídeo: navegadores buscam o frame mais próximo do tempo pedido, então intervalos de poucos milissegundos podem repetir o mesmo frame em vídeos com taxa de quadros baixa.
- Formatos de vídeo suportados são os que o seu navegador consegue reproduzir (geralmente MP4/WebM).

## Aplicativo Android (APK)

O repositório tem um app Android simples (pasta `android/`) que abre o Frame Slicer em tela cheia, com seletor de vídeo e downloads salvos na pasta Downloads do aparelho.

O APK é compilado automaticamente pelo GitHub Actions: abra a aba **Actions** do repositório, escolha a execução mais recente de **Gerar APK** e baixe o artefato **frame-slicer-apk**. Depois é só instalar o `app-debug.apk` no celular.

## Licença

MIT — use, copie e modifique à vontade.
