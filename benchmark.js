const { io } = require('socket.io-client');

const URL_SERVIDOR = 'http://localhost:3000';
const TOTAL_CLIENTES = 50;       // Número de clientes concurrentes
const MENSAJES_POR_CLIENTE = 10; // Paquetes enviados por cada cliente

let latencias = [];
let clientesConectados = 0;

console.log(`Iniciando simulación con ${TOTAL_CLIENTES} clientes concurrentes...`);

for (let i = 1; i <= TOTAL_CLIENTES; i++) {
    const cliente = io(URL_SERVIDOR, { transports: ['websocket'] });

    cliente.on('connect', () => {
        clientesConectados++;
        cliente.emit('unirse_sala', {
            usuario: `Bot_${i}`,
            rol: 'Tester',
            sala: i % 2 === 0 ? 'sala-general' : 'sala-soporte'
        });

        // Cuando todos los clientes estén conectados, iniciar ráfaga de medición
        if (clientesConectados === TOTAL_CLIENTES) {
            medirLatenciaConcurrente();
        }
    });

    // Guardamos referencia para enviar pings
    global.clientes = global.clientes || [];
    global.clientes.push(cliente);
}

function medirLatenciaConcurrente() {
    let respuestasRecibidas = 0;
    const totalPaquetes = TOTAL_CLIENTES * MENSAJES_POR_CLIENTE;

    global.clientes.forEach((cliente) => {
        for (let m = 0; m < MENSAJES_POR_CLIENTE; m++) {
            const inicio = performance.now();

            cliente.emit('ping_latencia', inicio, () => {
                const fin = performance.now();
                const rtt = fin - inicio; // Tiempo ida y vuelta en ms
                latencias.push(rtt);
                respuestasRecibidas++;

                if (respuestasRecibidas === totalPaquetes) {
                    const suma = latencias.reduce((a, b) => a + b, 0);
                    const promedio = (suma / latencias.length).toFixed(3);
                    const maxima = Math.max(...latencias).toFixed(3);
                    const minima = Math.min(...latencias).toFixed(3);

                    console.log('\n=== RESULTADOS DE RENDIMIENTO WEBSOCKET ===');
                    console.log(`Clientes concurrentes : ${TOTAL_CLIENTES}`);
                    console.log(`Total de paquetes     : ${totalPaquetes}`);
                    console.log(`Latencia mínima       : ${minima} ms`);
                    console.log(`Latencia máxima       : ${maxima} ms`);
                    console.log(`Latencia PROMEDIO     : ${promedio} ms`);
                    console.log('=========================================\n');

                    // Cerrar conexiones y finalizar
                    global.clientes.forEach((c) => c.disconnect());
                    process.exit(0);
                }
            });
        }
    });
}