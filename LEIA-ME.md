# TruckRoute GPS para ETS2

Aplicativo complementar para Windows 64 bits. O computador lê o mapa da instalação do Euro Truck Simulator 2 e serve uma interface em português para celulares, tablets e computadores na mesma rede. Use somente com o simulador.

## Abrir o GPS

1. Se estiver atualizando, feche o TruckRoute antes de substituir os arquivos. Abra **TruckRoute.exe** na pasta do projeto. Se recebeu o ZIP, extraia a pasta completa primeiro. O painel inicia o servidor e o leitor em segundo plano. Abrir de novo traz a janela existente para frente.
2. No celular ou tablet, conecte-se à mesma rede do PC e leia o QR Code. Se houver mais de um endereço, clique no IP para alternar entre redes. Se o Windows perguntar, permita acesso ao Node apenas em rede privada de confiança. Não compartilhe o link nem abra portas no roteador.
3. Abra o ETS2 pela Steam ou use o launcher oficial do TruckersMP. Se o jogo já estiver aberto, basta entrar na cabine. Aceite o aviso do SDK, se aparecer.
4. Minimize o painel enquanto joga. Para trocar de modo, saia do jogo, aguarde o encerramento e abra o outro modo. Deixe o painel e o mapa do celular abertos. O link continua válido na mesma rede e o GPS volta a receber dados quando a telemetria retorna. Fechar o painel encerra o GPS. Ao reabrir o painel, leia o novo código.

## Configuração no Windows x64

É necessário Node.js 22 ou 24. Não é preciso instalar dependências com npm. Na primeira execução, o mapa é preparado a partir da instalação local do jogo. Mantenha o executável junto dos outros arquivos. Para acesso rápido, crie um atalho do executável.

Se os dois plugins já estiverem instalados, nenhuma instalação ou troca de DLL é necessária. Se faltarem componentes, feche o jogo e use **Configurar GPS** uma vez. O painel pede confirmação antes de adicionar plugins. O instalador usa a telemetria RenCloud 1.12.1 e o leitor ETS2LA para ETS2 1.62. O download requer internet. As DLLs não acompanham o ZIP. O instalador verifica a arquitetura e, para o leitor de rotas, também a versão do jogo e o SHA-256. Ele não substitui DLLs existentes.

O TruckRoute apenas lê a telemetria e a navegação. Não usa os recursos de controle do ETS2LA nem transmite vídeo. O [projeto ETS2LA](https://ets2la.com/) declara suporte ao TruckersMP. Isso não certifica o TruckRoute, nem garante a disponibilidade do traçado em todas as versões. Antes de atualizar o jogo, confira a compatibilidade dos plugins. Se houver alerta de incompatibilidade, não prossiga com o componente incompatível.

## Seguir marcações e fretes do ETS2

Sem sinal, use **Simular viagem** no menu para testar o mapa. A demonstração termina quando a telemetria chega. **Sinal perdido** indica a última posição recebida.

Abra o mapa do jogo, marque um destino e volte à cabine. **Rota do ETS2** identifica a rota baseada nos pontos do simulador. Toque na faixa de chegada para consultar a fonte. **Rota aproximada** indica que parte do trajeto foi reconstruída. A integração lê até 6.000 pontos a cada meio segundo. Se uma alteração não aparecer, volte à cabine, retome o jogo e, se necessário, refaça a marcação. Algumas mudanças com o mesmo número de pontos podem não ser publicadas pelo plugin.

Com **Telemetria básica**, o jogo não enviou os pontos da rota. Nesse caso, **Frete · rota local** indica uma rota calculada até a coleta, a empresa de entrega ou o centro da cidade disponível. Sem frete, uma marcação manual pode mostrar apenas tempo e distância. A linha exata e as paradas dependem do leitor de rotas nos dois modos.

## Frete com parada intermediária

Com a carga engatada, marque o ponto no mapa do ETS2 e volte à cabine. Toque em **Visão geral da rota** para ver o trajeto completo. Quando a sequência identifica o fim de uma etapa, o TruckRoute desenha uma parada numerada em laranja. A entrega continua em vermelho. Se o jogo enviar uma linha contínua sem indicar o ponto exato, o desvio pode aparecer sem o número.

O app preserva os trechos conhecidos se precisar reconstruir uma ligação. Se o leitor enviar só o trajeto até a parada, o TruckRoute tenta completar o restante até a empresa ou cidade de destino e indica **Rota aproximada**. O tempo e a distância do rodapé continuam sendo os informados pelo simulador e podem cobrir apenas a etapa atual. Sem um novo traçado publicado pelo leitor, a quilometragem por si só não identifica a parada.

## Navegação no celular e no tablet

Ao atualizar, feche e abra o TruckRoute uma vez para reconstruir o mapa a partir dos arquivos locais do jogo. Conecte o celular pelo novo QR Code.

- O cartão no alto mostra a distância até a próxima conversão. Quando há uma segunda manobra, **Depois** mostra a distância a partir do fim da primeira. As setas brancas sobre a linha ciano seguem o caminho calculado. O GPS não indica uma faixa obrigatória nem o estado dos semáforos.
- O relógio ao lado da bússola acompanha o jogo. O rodapé mostra destino, horário de chegada, duração, quilometragem e carga quando disponível. Toque nele para ver detalhes e a origem da rota. A engrenagem abre **Configurações**. Toque em uma das três prévias para mudar a câmera. Você pode ajustar tema, zoom automático, tela acesa e tela cheia na mesma janela. Use o X para voltar ao mapa. Os comandos em **Viagem e conexão** abrem a função escolhida.
- O indicador com borda amarela mostra a marcha do painel do caminhão. O arco ao redor da bomba indica o nível do tanque quando há capacidade disponível. Toque nele para consultar a autonomia.
- No celular, toque numa área livre para exibir os botões de zoom por alguns segundos. Também é possível usar dois dedos. A mira retoma o acompanhamento com o último zoom de navegação. O zoom usado na visão geral ou ao explorar o mapa é temporário.

## Tela acesa durante a viagem

Em celulares e tablets com toque, **Configurações → Manter tela acesa** começa ligado. A preferência fica salva no navegador para esse endereço. Deixe a página do GPS em primeiro plano. Ao trocar de aplicativo, a função é suspensa e o TruckRoute tenta retomá-la quando você volta. Desative a opção se quiser usar o tempo de bloqueio normal.

- **Ativa** indica que o navegador concedeu a solicitação de tela acesa.
- **Alternativa** indica que o recurso nativo está ausente, como pode ocorrer ao acessar o endereço HTTP da rede local. O GPS reproduz no próprio navegador uma camada de cor sem som, com um quadro por segundo. O arquivo sky.mp4 tem cerca de 3,4 KB. Nenhuma imagem do jogo é capturada. Esse modo depende do aparelho e não garante que o bloqueio automático será evitado.
- **Toque para ativar** pede um toque na área livre do mapa. Se aparecer **Indisponível**, confira a economia de bateria e tente desativar e reativar o recurso. O navegador ou sistema pode negar o pedido.

## Câmera e pontos de interesse

O botão de ângulo na lateral direita mostra o ângulo atual. Toque nele para alternar entre **35°**, **70°** e **2D**, ou use **Configurações → Ângulo de visão**. A preferência fica salva no navegador. A visão de 35° é a inicial. A **Câmera baixa · 70°** aproxima a via em primeiro plano e deixa a seta azul com contorno branco mais perto da parte inferior da tela. As duas vistas inclinadas acompanham o sentido do caminhão.

Ao arrastar o mapa, usar a visão geral ou fixar o norte, a vista volta ao plano. Toque na mira para acompanhar o caminhão. Se o norte estiver fixo, toque novamente na bússola. Ao afastar muito o zoom, o app também usa 2D e oculta ícones para preservar a leitura. Aproxime para recuperar o ângulo selecionado.

Os ícones do mapa identificam postos em verde, oficinas em laranja, locais de descanso em roxo e garagens em azul. Também mostram pedágios, balsas, trens e empresas. Os nomes das empresas vêm das definições locais quando disponíveis. Quando falta espaço, alguns nomes são ocultados ou abreviados. Um traço curto liga um ícone deslocado ao ponto correspondente. Toque em um deles para ver a cidade mais próxima e a distância em linha reta. Se quiser ir até lá, toque em **Navegar até aqui**. Isso troca a rota neste aparelho. Para manter o frete e adicionar uma parada, marque o ponto no mapa do ETS2. O botão **Seguir rota do jogo** restaura o acompanhamento.

A busca pela lupa tem uma faixa de categorias que desliza na horizontal. Os resultados mais próximos aparecem primeiro. Também dá para pesquisar por termos como dormir, hotel ou diesel. Os locais são identificados a partir de modelos e marcações do mapa. Alguns podem faltar ou aparecer em uma posição aproximada. Confirme no jogo onde é permitido descansar ou abastecer.

O zoom ajustado enquanto o GPS segue o caminhão é mantido ao trocar de câmera, recalcular a rota ou concluir a entrega. O navegador guarda esse ajuste, o ângulo, a orientação e a opção de zoom automático para o mesmo endereço e porta do PC. Para manter a escala fixa mesmo quando a velocidade muda, desative **Configurações → Zoom automático**.

## Alinhamento da seta e zoom de perto

O TruckRoute aproxima a seta do eixo da estrada quando a posição e a direção são compatíveis com a rota ou com uma via próxima. O ajuste funciona também em navegação livre. Se não encontrar uma via compatível, o aplicativo usa a posição recebida. A correção é visual e preserva as coordenadas originais para a telemetria e o recálculo. Vias paralelas, cruzamentos e acessos privados podem gerar ambiguidades.

Quando os dados do ETS2 são compatíveis, o GPS usa os pontos do mapa das interseções para desenhar acessos, bifurcações e rotatórias. O traçado recebido do jogo e as rotas locais seguem esses pontos. Em rotatórias com sentido identificado, as pequenas setas mostram a circulação. Nos cruzamentos em desnível, a altura das vias determina qual passa por cima. O marcador de posto usa o ponto de abastecimento quando disponível. O navegador pode terminar a rota no acesso mais próximo da bomba.

O mapa alterna para uma representação simplificada quando não é possível identificar a geometria ou a orientação do local. A leitura detalhada foi testada com os modelos de mapa da versão 25 do formato PPD. O servidor mantém os dados extraídos no computador. O ZIP contém o código do leitor e deixa os arquivos do jogo de fora.

No zoom de navegação, o aplicativo desenha as curvas das vias, suas bordas e os contornos de pátios e construções diretamente na tela. Onde há dados de faixas, ele desenha divisões indicativas. Elas não representam a posição do veículo em uma faixa específica. A pintura real e os limites dos pátios podem diferir no simulador.

## Desempenho no celular

A navegação reaproveita a geometria vetorial da região visível. Em vistas mais amplas, o aparelho reaproveita até 72 blocos do mapa. Em zoom distante, o app simplifica as estradas e a linha de navegação. A primeira abertura de uma região pode levar mais tempo. Durante a condução e a demonstração, a seta acompanha a curva antes de a câmera se alinhar. O GPS suaviza os deslocamentos laterais entre vias próximas e mantém a seta apontada para a frente do caminhão ao dar ré. A preferência do sistema por movimento reduzido desativa essa suavização.

## Usar o GPS

- A lupa permite buscar cidade, empresa, posto, pedágio, oficina ou travessia. As distâncias na busca são em linha reta no cenário. Também é possível manter o dedo pressionado sobre o mapa para navegar até a estrada mais próxima.
- Arraste para explorar, aproxime com dois dedos e use a mira para voltar ao caminhão. A bússola alterna entre norte fixo e sentido de condução. O botão de rota mostra o caminho inteiro.
- Toque no alto-falante para ativar a voz em português. A disponibilidade depende do navegador e das vozes instaladas. No menu, altere tema, zoom automático e tela cheia onde disponível.
- Toque na faixa de chegada para consultar a autonomia e as próximas manobras ou encerrar a rota. O menu permite voltar ao destino do frete após uma escolha manual. Nada é escrito no GPS do ETS2.
- A distância da próxima manobra usa metros do cenário. Com frete automático e dados de navegação válidos, o rodapé usa o relógio, o tempo e a distância restantes do jogo. Em rotas próprias, ≈ indica estimativa com escala rodoviária de 1:19 e velocidade de referência de 70 km/h. Cidades e Reino Unido podem ter outras escalas.

## Se não conectar

- Se não houver sinal, confira o painel do PC e o aviso do SDK ao iniciar o jogo. Use Configurar GPS se o painel indicar que há componentes ausentes.
- Se o jogo não for encontrado, abra o ETS2 uma vez pela Steam e reinicie o painel. Para uma pasta personalizada, defina a variável de ambiente ETS2_DIR com a pasta que contém base_map.scs.
- Celular sem acesso. Use o QR atual, confira a rede privada e o acesso do Node à porta TCP 8462. Redes de convidados podem bloquear a comunicação entre aparelhos. O endereço 127.0.0.1 só funciona no PC.
- Mapa desatualizado. Com o servidor fechado, remova local.version da pasta do TruckRoute e inicie novamente. O cache é criado a partir dos arquivos do jogo e deve ficar no PC do jogador.
- Para desinstalar, feche o painel e o jogo e remova a pasta do TruckRoute. Só remova scs-telemetry.dll ou ets2la_plugin.dll da pasta de plugins se forem exclusivas deste projeto e nenhum outro aplicativo as usar.

## Alcance e testes

O mapa usa uma superfície plana com projeção em perspectiva nas vistas inclinadas. Prédios e relevo não são modelados em 3D. O servidor usa Node.js, PowerShell, memória compartilhada Local\SCSTelemetry em modo leitura e eventos HTTP. A DLL é de terceiros e não acompanha o ZIP. A interface usa Canvas, o grafo rodoviário local e A*. A telemetria básica não fornece a linha completa do GPS. O leitor de rotas consulta Local\ETS2LARoute em modo leitura. As instruções e a interpolação das curvas são locais. Restrições de conversão, faixas, rotatórias, acessos privados, estradas fechadas e pontos de entrega podem divergir. Não há tráfego ao vivo. Siga as placas e o GPS do simulador em caso de dúvida.

Base usada nos testes locais: ETS2 1.62.4.2s. DLCs, novos formatos do mapa, ProMods e alterações exclusivas do TruckersMP não foram validados. Não há aprovação oficial nem teste em servidor online. Confira as regras atuais do TruckersMP antes de usar. Não há garantia de compatibilidade.

- node desktop-test.js simula a troca de sessão pelo mesmo link e verifica o encerramento do servidor.
- node test.js verifica o leitor com blocos de memória de teste no Windows e calcula trajetos com os arquivos locais do jogo.
- node browser-test.js exige Playwright e Chrome. Exercita seis telas, os manipuladores HTTP em processo, QR Code em rede privada, pesquisa por serviços, ícones tocáveis, troca de ângulo, simulação de viagem, coleta, entrega, mudanças de rota simuladas, cancelamento e perda de sinal. Não é teste de rede Wi-Fi física.
- node browser-test.js --settings testa os ajustes consecutivos sem fechar a janela em seis tamanhos de tela e a chegada da telemetria.
- node browser-test.js --atlas gera imagens de conferência para rotatória, posto e viaduto.
- node browser-test.js --camera verifica a preservação do zoom após a troca de câmera, o recálculo, a entrega e a reabertura do GPS. Verifica também curvas, deslocamento lateral, parada e ré.
- node browser-test.js --awake verifica a solicitação nativa no Chrome, a alternativa em HTTP, a pausa e o retorno, o toque de autorização e a preferência salva. O teste não mede o bloqueio físico de um celular.
- node browser-test.js --drive simula um caminhão com carga próximo a um posto, testa o toque no ícone, o zoom e possíveis sobreposições em seis telas.
- node browser-test.js --bands verifica a câmera de 70° em navegação livre, com o jogo pausado e em movimento. Simula o recorte em telas de alta densidade e verifica a estrada sob a seta após a rotação da tela.
- node browser-test.js --detail simula um desvio lateral de 8 metros em uma curva de Calais a Duisburg, verifica a linha ciano sob a seta nas três câmeras e gera imagens para conferir o alinhamento e o tema claro.
- node browser-test.js --bench mede a mediana e o percentil 90 de 15 atualizações nos três ângulos com zoom normal e máximo, além de dois níveis de zoom afastado. O Chrome roda sem GPU, com janela de 390 × 844 e densidade 2. O teste inclui a espera pela animação do navegador, com mapa já carregado. Não representa o FPS do simulador ou do celular.
- A leitura ao vivo na cabine, o download do instalador e o acesso por aparelhos físicos precisam ser confirmados no PC do jogador.

## Créditos

SCS Software — ETS2 e Telemetry SDK, https://modding.scssoft.com/wiki/Documentation/Engine/SDK/Telemetry
RenCloud — https://github.com/RenCloud/scs-sdk-plugin
ETS2LA — https://github.com/ETS2LA/plugin e https://github.com/ETS2LA/ETS2LA/tree/d61efcba2f5f4501f6f7914d014ed5e516878311/Assets/SDKs/1.62/Windows
QRCode for JavaScript de Kazuhiko Arase, versão distribuída com qrcode-terminal. Avisos nos arquivos da pasta QRCode.

