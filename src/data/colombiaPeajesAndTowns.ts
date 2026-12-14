import { IntermediateStopPoint, PeajeInfo } from '../types/sim';

export const COLOMBIA_PEAJES: PeajeInfo[] = [
  { id: 'chusaca', name: 'Peaje Chusacá', corridor: 'Bogotá - Girardot', coords: [4.5458, -74.2422], busFeeCop: 23400 },
  { id: 'chinauta', name: 'Peaje Chinauta', corridor: 'Bogotá - Girardot', coords: [4.2878, -74.4778], busFeeCop: 24800 },
  { id: 'flandes', name: 'Peaje Flandes', corridor: 'Girardot - Ibagué', coords: [4.2858, -74.8286], busFeeCop: 22100 },
  { id: 'gualanday', name: 'Peaje Gualanday', corridor: 'Girardot - Ibagué', coords: [4.2742, -75.0445], busFeeCop: 25600 },
  { id: 'cocora-linea', name: 'Peaje Túnel de La Línea', corridor: 'Ibagué - Armenia', coords: [4.4622, -75.5142], busFeeCop: 34200 },
  { id: 'corozal-valle', name: 'Peaje Corozal', corridor: 'Armenia - Cali', coords: [4.3248, -75.9512], busFeeCop: 24900 },
  { id: 'uribe-tulua', name: 'Peaje Uribe', corridor: 'Tuluá - Buga', coords: [4.1612, -76.1615], busFeeCop: 23800 },
  { id: 'betania-valle', name: 'Peaje Betania', corridor: 'Buga - Cali', coords: [3.7712, -76.3315], busFeeCop: 22600 },
  { id: 'estambul', name: 'Peaje Estambul', corridor: 'Palmira - Cali', coords: [3.5112, -76.4018], busFeeCop: 21500 },
  { id: 'cerritos', name: 'Peaje Cerritos II', corridor: 'Pereira - Cartago', coords: [4.8012, -75.8312], busFeeCop: 23200 },
  { id: 'tarapaca', name: 'Peaje Tarapacá I', corridor: 'Pereira - Chinchiná', coords: [4.9012, -75.6212], busFeeCop: 22900 },
  { id: 'supia-peaje', name: 'Peaje Supía / La Pintada', corridor: 'Manizales - La Pintada', coords: [5.5612, -75.6112], busFeeCop: 23400 },
  { id: 'primavera-med', name: 'Peaje Primavera / Amagá', corridor: 'La Pintada - Medellín', coords: [6.0412, -75.6312], busFeeCop: 24500 },
  { id: 'loboguerrero', name: 'Peaje Loboguerrero', corridor: 'Cali - Buenaventura', coords: [3.7654, -76.6821], busFeeCop: 24200 },
  { id: 'villa-rica', name: 'Peaje Villa Rica', corridor: 'Cali - Popayán', coords: [3.1684, -76.4622], busFeeCop: 22400 },
  { id: 'tunia', name: 'Peaje Tunía', corridor: 'Cali - Popayán', coords: [2.6688, -76.5482], busFeeCop: 21900 },
  { id: 'el-bordo', name: 'Peaje El Bordo', corridor: 'Popayán - Pasto', coords: [2.1145, -76.9822], busFeeCop: 23500 },
  { id: 'cano', name: 'Peaje Cano', corridor: 'Popayán - Pasto', coords: [1.5682, -77.2654], busFeeCop: 24400 },
  { id: 'el-placer', name: 'Peaje El Placer', corridor: 'Pasto - Ipiales', coords: [1.0315, -77.5234], busFeeCop: 22800 },
  { id: 'siberia', name: 'Peaje Siberia / Calle 80', corridor: 'Bogotá - Villeta', coords: [4.7568, -74.1642], busFeeCop: 23200 },
  { id: 'caicero', name: 'Peaje Caiquero', corridor: 'Villeta - Guaduas', coords: [5.0398, -74.5162], busFeeCop: 24600 },
  { id: 'coran', name: 'Peaje El Korán', corridor: 'Puerto Salgar - Puerto Boyacá', coords: [5.6844, -74.6312], busFeeCop: 25400 },
  { id: 'puerto-triunfo', name: 'Peaje Puerto Triunfo', corridor: 'Bogotá - Medellín', coords: [5.8942, -74.6822], busFeeCop: 26800 },
  { id: 'cocorna', name: 'Peaje Cocorná', corridor: 'Bogotá - Medellín', coords: [6.0384, -75.1112], busFeeCop: 24900 },
  { id: 'santuario', name: 'Peaje Santuario', corridor: 'Bogotá - Medellín', coords: [6.1412, -75.2844], busFeeCop: 23400 },
  { id: 'las-palmas', name: 'Peaje Túnel de Oriente', corridor: 'Rionegro - Medellín', coords: [6.1912, -75.4782], busFeeCop: 27900 },
  { id: 'trapiche', name: 'Peaje El Trapiche', corridor: 'Medellín - Nordeste / Norte', coords: [6.3788, -75.4622], busFeeCop: 24200 },
  { id: 'llanos-cuiva', name: 'Peaje Llanos de Cuivá', corridor: 'Medellín - Caucasia', coords: [6.8312, -75.4982], busFeeCop: 23100 },
  { id: 'taraza', name: 'Peaje Tarazá', corridor: 'Medellín - Caucasia', coords: [7.5812, -75.3982], busFeeCop: 24600 },
  { id: 'la-apartada', name: 'Peaje La Apartada', corridor: 'Caucasia - Montería', coords: [8.0612, -75.3712], busFeeCop: 22900 },
  { id: 'purgatorio', name: 'Peaje Purgatorio', corridor: 'Montería - Sincelejo', coords: [8.8812, -75.7312], busFeeCop: 22400 },
  { id: 'gambote', name: 'Peaje Gambote', corridor: 'Sincelejo - Cartagena', coords: [10.1612, -75.2912], busFeeCop: 23800 },
  { id: 'turbaco', name: 'Peaje Turbaco', corridor: 'Cartagena - Barranquilla', coords: [10.3312, -75.4112], busFeeCop: 19600 },
  { id: 'marahuaco', name: 'Peaje Marahuaco', corridor: 'Vía al Mar Cartagena - Barranquilla', coords: [10.6184, -75.3612], busFeeCop: 24500 },
  { id: 'puerto-colombia', name: 'Peaje Papiros', corridor: 'Barranquilla - Cartagena', coords: [11.0084, -74.9112], busFeeCop: 21200 },
  { id: 'tasajera', name: 'Peaje Tasajera', corridor: 'Barranquilla - Santa Marta', coords: [10.9812, -74.3312], busFeeCop: 23400 },
  { id: 'neguanje', name: 'Peaje Neguanje', corridor: 'Santa Marta - Riohacha', coords: [11.2782, -74.0212], busFeeCop: 21800 },
  { id: 'palomino-peaje', name: 'Peaje Palomino', corridor: 'Santa Marta - Riohacha', coords: [11.2452, -73.5412], busFeeCop: 22400 },
  { id: 'tucurinca', name: 'Peaje Tucurinca', corridor: 'Santa Marta - Bosconia', coords: [10.6412, -74.1612], busFeeCop: 22900 },
  { id: 'la-loma', name: 'Peaje La Loma', corridor: 'Bosconia - Aguachica', coords: [9.6112, -73.6012], busFeeCop: 23700 },
  { id: 'pajaro', name: 'Peaje Morrison / Pailitas', corridor: 'Aguachica - San Alberto', coords: [8.6412, -73.6212], busFeeCop: 24100 },
  { id: 'la-gomez', name: 'Peaje La Gómez', corridor: 'Ruta del Sol - Bucaramanga', coords: [7.4912, -73.6512], busFeeCop: 25200 },
  { id: 'lebron-rionegro', name: 'Peaje Rionegro', corridor: 'Bucaramanga - San Alberto', coords: [7.2612, -73.1512], busFeeCop: 23600 },
  { id: 'picacho', name: 'Peaje El Picacho', corridor: 'Bucaramanga - Pamplona', coords: [7.1212, -72.9212], busFeeCop: 22500 },
  { id: 'los-acacios', name: 'Peaje Los Acacios', corridor: 'Pamplona - Cúcuta', coords: [7.6812, -72.6012], busFeeCop: 21800 },
  { id: 'andes-norte', name: 'Peaje Andes', corridor: 'Bogotá - Tunja', coords: [4.8612, -74.0212], busFeeCop: 22400 },
  { id: 'el-roble', name: 'Peaje El Roble', corridor: 'Bogotá - Tunja', coords: [5.0712, -73.8112], busFeeCop: 21800 },
  { id: 'albarracin', name: 'Peaje Albarracín', corridor: 'Chocontá - Tunja', coords: [5.3312, -73.5312], busFeeCop: 21500 },
  { id: 'tuta', name: 'Peaje Tuta', corridor: 'Tunja - Duitama', coords: [5.6912, -73.2212], busFeeCop: 21200 },
  { id: 'oiba', name: 'Peaje Oiba', corridor: 'Barbosa - San Gil', coords: [6.2612, -73.3012], busFeeCop: 22600 },
  { id: 'curiti', name: 'Peaje Curití', corridor: 'San Gil - Bucaramanga', coords: [6.6112, -73.0712], busFeeCop: 22900 },
  { id: 'boqueron', name: 'Peaje Boquerón I', corridor: 'Bogotá - Villavicencio', coords: [4.4612, -74.0112], busFeeCop: 28900 },
  { id: 'naranjal', name: 'Peaje Naranjal', corridor: 'Bogotá - Villavicencio', coords: [4.2512, -73.8112], busFeeCop: 25600 },
  { id: 'pipiral', name: 'Peaje Pipiral', corridor: 'Bogotá - Villavicencio', coords: [4.1812, -73.6812], busFeeCop: 36900 },
  { id: 'neiva-patio', name: 'Peaje Neiva', corridor: 'Girardot - Neiva', coords: [3.1112, -75.2512], busFeeCop: 22800 },
  { id: 'espinal-saldana', name: 'Peaje Saldaña', corridor: 'Espinal - Neiva', coords: [3.9112, -75.0112], busFeeCop: 21900 },
  { id: 'ochoa-uraba', name: 'Peaje Túnel de Occidente', corridor: 'Medellín - Urabá', coords: [6.3482, -75.6981], busFeeCop: 28400 },
  { id: 'mutata-uraba', name: 'Peaje Mutatá', corridor: 'Dabeiba - Apartadó', coords: [7.2412, -76.4361], busFeeCop: 22500 },
  { id: 'yopal-oaxaca', name: 'Peaje Puente Amarillo', corridor: 'Villavicencio - Yopal', coords: [4.2562, -73.4712], busFeeCop: 23400 },
  { id: 'veracruz-llano', name: 'Peaje Veracruz', corridor: 'Villavicencio - Granada / Yopal', coords: [4.6251, -73.0581], busFeeCop: 22900 },
  { id: 'ocobo-meta', name: 'Peaje Ocoa', corridor: 'Villavicencio - Acacías', coords: [4.0612, -73.6712], busFeeCop: 21400 },
  { id: 'valle-neiva-alt', name: 'Peaje Altamira', corridor: 'Neiva - Florencia / Pitalito', coords: [2.0622, -75.7881], busFeeCop: 22100 },
  { id: 'tunel-guamuez', name: 'Peaje El Vergel', corridor: 'Pitalito - Mocoa', coords: [1.3182, -76.5941], busFeeCop: 22400 },
  { id: 'barranca-lizama', name: 'Peaje La Lizama', corridor: 'Bucaramanga - Barrancabermeja', coords: [7.1052, -73.5912], busFeeCop: 23800 },
  { id: 'casablanca-zipa', name: 'Peaje Casablanca', corridor: 'Zipaquirá - Ubaté - Chiquinquirá', coords: [5.0782, -73.9612], busFeeCop: 21600 },
  { id: 'cisneros-peaje', name: 'Peaje Trapiche / Cisneros', corridor: 'Medellín - Remedios', coords: [6.5312, -75.0882], busFeeCop: 24200 },
  { id: 'rio-bogota-13', name: 'Peaje Río Bogotá (Calle 13)', corridor: 'Bogotá - Facatativá', coords: [4.7012, -74.2115], busFeeCop: 21400 },
  { id: 'el-corzo', name: 'Peaje El Corzo', corridor: 'Facatativá - Sasaima', coords: [4.8415, -74.3652], busFeeCop: 22100 },
  { id: 'honda-armero', name: 'Peaje Honda / Brisas', corridor: 'Honda - La Dorada', coords: [5.3182, -74.7145], busFeeCop: 22900 },
  { id: 'puerto-libre-peaje', name: 'Peaje Puerto Libre', corridor: 'La Dorada - Puerto Boyacá', coords: [5.7812, -74.6345], busFeeCop: 23700 },
  { id: 'zambito', name: 'Peaje Zambito', corridor: 'Puerto Boyacá - Dagotá', coords: [6.2245, -74.4512], busFeeCop: 24500 },
  { id: 'aguas-negras', name: 'Peaje Aguas Negras (Dagotá)', corridor: 'Magdalena Medio - San Alberto', coords: [6.8852, -74.0215], busFeeCop: 25100 },
  { id: 'san-martin-cesar', name: 'Peaje San Martín', corridor: 'San Alberto - Aguachica', coords: [8.0012, -73.5112], busFeeCop: 23200 },
  { id: 'pailitas-peaje', name: 'Peaje Pailitas', corridor: 'Aguachica - Curumaní', coords: [8.9512, -73.6245], busFeeCop: 23900 },
  { id: 'rincon-hondo', name: 'Peaje Rincón Hondo', corridor: 'Curumaní - Bosconia / Codazzi', coords: [9.4912, -73.5415], busFeeCop: 23400 },
  { id: 'san-diego-cesar', name: 'Peaje San Diego', corridor: 'Codazzi - La Paz - Valledupar', coords: [10.3352, -73.1812], busFeeCop: 22800 },
  { id: 'rio-seco-guajira', name: 'Peaje Río Seco / Hatonuevo', corridor: 'Valledupar - Maicao', coords: [10.8952, -72.8912], busFeeCop: 22300 },
  { id: 'alto-pino', name: 'Peaje Alto Pino', corridor: 'Albania - Maicao', coords: [11.2982, -72.5112], busFeeCop: 21900 },
  { id: 'copey-peaje', name: 'Peaje El Copey', corridor: 'Bosconia - Fundación', coords: [10.1512, -73.9612], busFeeCop: 23100 },
  { id: 'sabanagrande', name: 'Peaje Sabanagrande', corridor: 'Bosconia - Barranquilla', coords: [10.7882, -74.7545], busFeeCop: 22600 },
  { id: 'yucao-meta', name: 'Peaje Yucao', corridor: 'Villavicencio - Puerto López', coords: [4.1112, -73.2412], busFeeCop: 22200 },
  { id: 'cambao-peaje', name: 'Peaje Cambao', corridor: 'Honda - Cambao - Girardot', coords: [4.9012, -74.7812], busFeeCop: 22700 },
  { id: 'pubenza-girardot', name: 'Peaje Pubenza / Nariño', corridor: 'Cambao - Girardot', coords: [4.4612, -74.8212], busFeeCop: 23100 },
  { id: 'los-cauchos', name: 'Peaje Los Cauchos', corridor: 'Garzón - Neiva', coords: [2.7812, -75.3412], busFeeCop: 22400 },
  { id: 'pata-huila', name: 'Peaje Patá', corridor: 'Neiva - Natagaima', coords: [3.3912, -75.1512], busFeeCop: 22100 },
  { id: 'chicoral', name: 'Peaje Chicoral', corridor: 'Espinal - Ibagué', coords: [4.2152, -74.9812], busFeeCop: 22500 },
  { id: 'alvarado-peaje', name: 'Peaje Alvarado', corridor: 'Ibagué - Honda', coords: [4.5682, -74.9512], busFeeCop: 22900 },
  { id: 'garzon-peaje', name: 'Peaje Laberinto / Garzón', corridor: 'Florencia - Neiva', coords: [1.9612, -75.6912], busFeeCop: 22300 },
  { id: 'soata-peaje', name: 'Peaje Soatá / Onzaga', corridor: 'Duitama - Málaga', coords: [6.3412, -72.6812], busFeeCop: 21900 },
  { id: 'pamplonita', name: 'Peaje Pamplonita', corridor: 'Pamplona - Cúcuta', coords: [7.5212, -72.6212], busFeeCop: 22100 },
  { id: 'el-crucero-boyaca', name: 'Peaje El Crucero', corridor: 'Sogamoso - Aguazul', coords: [5.5612, -72.7612], busFeeCop: 22700 },
  { id: 'san-pedro-casanare', name: 'Peaje San Pedro', corridor: 'Yopal - Tame', coords: [6.0212, -71.8812], busFeeCop: 22400 },
  { id: 'la-cabuya-arauca', name: 'Peaje La Cabuya', corridor: 'Tame - Arauca', coords: [6.7612, -71.2412], busFeeCop: 21800 },
  { id: 'cisneros-valle', name: 'Peaje Cisneros (Valle)', corridor: 'Buenaventura - Buga', coords: [3.7782, -76.7612], busFeeCop: 23600 },
  { id: 'mediacanoa', name: 'Peaje Mediacanoa', corridor: 'Loboguerrero - Buga', coords: [3.8812, -76.3912], busFeeCop: 22900 },
  { id: 'circasia-cafe', name: 'Peaje Circasia', corridor: 'Armenia - Pereira', coords: [4.6182, -75.6312], busFeeCop: 23200 },
  { id: 'cerritos-uno', name: 'Peaje Cerritos I', corridor: 'Cartago - La Virginia', coords: [4.8412, -75.8612], busFeeCop: 22800 },
  { id: 'acapulco-risaralda', name: 'Peaje Acapulco / Irra', corridor: 'La Virginia - La Pintada', coords: [5.2812, -75.7212], busFeeCop: 23500 },
  { id: 'san-marcos-sucre', name: 'Peaje San Marcos / El Viajano', corridor: 'Caucasia - Coveñas', coords: [8.6412, -75.4612], busFeeCop: 22700 },
  { id: 'san-onofre', name: 'Peaje San Onofre', corridor: 'Tolú - Cartagena', coords: [9.7412, -75.5212], busFeeCop: 23200 },
  { id: 'san-bernardo-caldas', name: 'Peaje San Bernardo / Letras', corridor: 'Fresno - Manizales', coords: [5.0562, -75.3422], busFeeCop: 23400 },
  { id: 'el-banco-peaje', name: 'Peaje El Burro / El Banco', corridor: 'San Alberto - El Banco - Magangué', coords: [8.9612, -73.8112], busFeeCop: 22900 },
  { id: 'riogrande-uraba', name: 'Peaje Río Grande / Urabá', corridor: 'Apartadó - Turbo', coords: [7.9122, -76.7242], busFeeCop: 23100 },
  { id: 'los-manguitos-monteria', name: 'Peaje Los Manguitos', corridor: 'Arboletes - Montería', coords: [8.7982, -76.1212], busFeeCop: 22500 },
  { id: 'guarne-copacabana', name: 'Peaje Guarne / Copacabana', corridor: 'Autopista Medellín - Bogotá', coords: [6.2982, -75.4682], busFeeCop: 24100 },
  { id: 'san-martin-meta', name: 'Peaje Iracá / San Martín', corridor: 'Villavicencio - San José del Guaviare', coords: [3.6942, -73.6982], busFeeCop: 22600 },
  { id: 'san-juan-cesar-peaje', name: 'Peaje San Juan del Cesar', corridor: 'Valledupar - Fonseca - Riohacha', coords: [10.7612, -73.0112], busFeeCop: 22200 },
  { id: 'plato-magdalena-peaje', name: 'Peaje Plato / Zambrano', corridor: 'Bosconia - Plato - El Carmen de Bolívar', coords: [9.7912, -74.8112], busFeeCop: 23400 },
  { id: 'calamar-bolivar-peaje', name: 'Peaje Puente Calamar', corridor: 'Barranquilla - Calamar - Sincelejo', coords: [10.2412, -74.9212], busFeeCop: 22600 },
  { id: 'chitag-arauca-peaje', name: 'Peaje Chitagá / Saravena', corridor: 'Pamplona - Saravena', coords: [7.1312, -72.4212], busFeeCop: 21900 },
  { id: 'purace-macizo', name: 'Peaje Puracé / Macizo', corridor: 'Popayán - Pitalito', coords: [2.2912, -76.3812], busFeeCop: 22400 },
];

export const COLOMBIA_TOWNS: Array<{
  name: string;
  department: string;
  coords: [number, number];
  geography: string;
  isMealStop?: boolean;
  mealNote?: string;
}> = [
  // Cordillera Oriental & Boyacá / Santanderes
  { name: 'Soacha', department: 'Cundinamarca', coords: [4.5794, -74.2168], geography: 'Cordillera Oriental (2.565 m)' },
  { name: 'Fusagasugá', department: 'Cundinamarca', coords: [4.3365, -74.3638], geography: 'Cordillera Oriental (1.728 m)' },
  { name: 'Silvania', department: 'Cundinamarca', coords: [4.4028, -74.3881], geography: 'Cordillera Oriental (1.470 m)' },
  { name: 'Zipaquirá', department: 'Cundinamarca', coords: [5.0221, -74.0048], geography: 'Altiplano Cundiboyacense (2.650 m)' },
  { name: 'Chía', department: 'Cundinamarca', coords: [4.8616, -74.0586], geography: 'Sabana de Bogotá (2.562 m)' },
  { name: 'Ubaté', department: 'Cundinamarca', coords: [5.3092, -73.8147], geography: 'Altiplano / Cordillera Oriental' },
  { name: 'Chiquinquirá', department: 'Boyacá', coords: [5.6161, -73.8167], geography: 'Cordillera Oriental (2.556 m)' },
  { name: 'Villa de Leyva', department: 'Boyacá', coords: [5.6361, -73.5269], geography: 'Cordillera Oriental (2.149 m)' },
  { name: 'Chocontá', department: 'Cundinamarca', coords: [5.1464, -73.6856], geography: 'Cordillera Oriental (2.655 m)' },
  { name: 'Ventaquemada', department: 'Boyacá', coords: [5.3672, -73.5203], geography: 'Páramo / Cordillera Oriental (2.630 m)' },
  { name: 'Tunja', department: 'Boyacá', coords: [5.5353, -73.3563], geography: 'Altiplano / Cordillera Oriental (2.820 m)' },
  { name: 'Paipa', department: 'Boyacá', coords: [5.7803, -73.1169], geography: 'Altiplano Boyacense (2.525 m)' },
  {
    name: 'Duitama',
    department: 'Boyacá',
    coords: [5.8245, -73.0341],
    geography: 'Cordillera Oriental (2.590 m)',
    isMealStop: true,
    mealNote: 'Paradero gastronómico boyacense (corredor Cúcuta–Tunja–Málaga)',
  },
  { name: 'Sogamoso', department: 'Boyacá', coords: [5.7143, -72.9339], geography: 'Valle de Sugamuxi (2.569 m)' },
  { name: 'Arcabuco', department: 'Boyacá', coords: [5.7483, -73.4389], geography: 'Cordillera Oriental (2.739 m)' },
  { name: 'Barbosa', department: 'Santander', coords: [5.9325, -73.6203], geography: 'Cordillera Oriental (1.610 m)' },
  { name: 'Moniquirá', department: 'Boyacá', coords: [5.8758, -73.5736], geography: 'Cordillera Oriental (1.669 m)' },
  {
    name: 'Vadorreal (Vado Real)',
    department: 'Santander',
    coords: [6.0919, -73.4486],
    geography: 'Cordillera Oriental / Río Suárez (1.490 m)',
    isMealStop: true,
    mealNote: 'Paradero tradicional de comidas del corredor Bogotá–Bucaramanga',
  },
  { name: 'Oiba', department: 'Santander', coords: [6.2644, -73.3008], geography: 'Cordillera Oriental (1.420 m)' },
  { name: 'Socorro', department: 'Santander', coords: [6.4683, -73.2603], geography: 'Cordillera Oriental (1.230 m)' },
  { name: 'San Gil', department: 'Santander', coords: [6.5594, -73.1336], geography: 'Cañón del Chicamocha (1.114 m)' },
  { name: 'Aratoca', department: 'Santander', coords: [6.6958, -73.0211], geography: 'Cañón del Chicamocha' },
  { name: 'Pamplona', department: 'Norte de Santander', coords: [7.3758, -72.6481], geography: 'Cordillera Oriental / Páramo (2.342 m)' },
  { name: 'Málaga', department: 'Santander', coords: [6.6989, -72.7322], geography: 'Cordillera Oriental (2.200 m)' },
  { name: 'Capitanejo', department: 'Santander', coords: [6.5333, -72.6958], geography: 'Cañón del Chicamocha (1.090 m)' },
  { name: 'Soatá', department: 'Boyacá', coords: [6.3347, -72.6814], geography: 'Cordillera Oriental (1.950 m)' },
  { name: 'Ocaña', department: 'Norte de Santander', coords: [8.2377, -73.3561], geography: 'Cordillera Oriental (1.202 m)' },
  { name: 'Cáqueza', department: 'Cundinamarca', coords: [4.4056, -73.9481], geography: 'Cordillera Oriental (1.746 m)' },
  { name: 'Guayabetal', department: 'Cundinamarca', coords: [4.2278, -73.8161], geography: 'Piedemonte Oriental' },
  { name: 'Villeta', department: 'Cundinamarca', coords: [5.0144, -74.4731], geography: 'Vertiente Magdalena (850 m)' },
  {
    name: 'Guaduas',
    department: 'Cundinamarca',
    coords: [5.0694, -74.5981],
    geography: 'Cordillera Oriental (992 m)',
    isMealStop: true,
    mealNote: 'Paradero estratégico de comidas en vía Bogotá–Medellín / Ruta del Sol',
  },

  // Valle del Magdalena & Tolima / Huila
  { name: 'Melgar', department: 'Tolima', coords: [4.2048, -74.6408], geography: 'Valle del Magdalena (323 m)' },
  { name: 'Girardot', department: 'Cundinamarca', coords: [4.3005, -74.801], geography: 'Valle del Magdalena (289 m)' },
  { name: 'Espinal', department: 'Tolima', coords: [4.1492, -74.8842], geography: 'Planicie del Tolima (323 m)' },
  { name: 'Guamo', department: 'Tolima', coords: [4.0314, -74.9711], geography: 'Planicie del Tolima' },
  { name: 'Saldaña', department: 'Tolima', coords: [3.9306, -75.0158], geography: 'Valle del Alto Magdalena' },
  { name: 'Natagaima', department: 'Tolima', coords: [3.6214, -75.0958], geography: 'Valle del Alto Magdalena' },
  { name: 'Aipe', department: 'Huila', coords: [3.2225, -75.2369], geography: 'Valle del Alto Magdalena' },
  { name: 'Campoalegre', department: 'Huila', coords: [2.6861, -75.3256], geography: 'Valle del Magdalena' },
  { name: 'Gigante', department: 'Huila', coords: [2.3869, -75.5458], geography: 'Piedemonte Huilense' },
  { name: 'Garzón', department: 'Huila', coords: [2.1958, -75.6278], geography: 'Valle del Suaza / Huila' },
  { name: 'Pitalito', department: 'Huila', coords: [1.8539, -76.0508], geography: 'Macizo Colombiano (1.318 m)' },
  { name: 'San Agustín', department: 'Huila', coords: [1.8794, -76.2672], geography: 'Macizo Colombiano (1.730 m)' },
  {
    name: 'Honda',
    department: 'Tolima',
    coords: [5.2086, -74.7358],
    geography: 'Valle del Magdalena (225 m)',
    isMealStop: true,
    mealNote: 'Paradero fluvial de comidas en ruta Bogotá–Medellín y Costa',
  },
  { name: 'Mariquita', department: 'Tolima', coords: [5.1986, -74.8925], geography: 'Pie de Cordillera Central (495 m)' },
  { name: 'Fresno', department: 'Tolima', coords: [5.1525, -75.0361], geography: 'Cordillera Central (1.478 m)' },
  {
    name: 'La Dorada',
    department: 'Caldas',
    coords: [5.4539, -74.6644],
    geography: 'Valle del Magdalena Medio (178 m)',
    isMealStop: true,
    mealNote: 'Paradero mayor de alimentación y relevo en Ruta del Sol',
  },
  { name: 'Puerto Boyacá', department: 'Boyacá', coords: [5.9761, -74.5886], geography: 'Magdalena Medio (145 m)' },
  { name: 'Puerto Berrío', department: 'Antioquia', coords: [6.4911, -74.4036], geography: 'Magdalena Medio (125 m)' },
  { name: 'Barrancabermeja', department: 'Santander', coords: [7.0653, -73.8547], geography: 'Valle del Magdalena Medio (75 m)' },

  // Cordillera Central, Nordeste Antioqueño, Eje Cafetero & Antioquia
  {
    name: 'Cajamarca',
    department: 'Tolima',
    coords: [4.4422, -75.4281],
    geography: 'Cordillera Central / La Línea (1.814 m)',
    isMealStop: true,
    mealNote: 'Paradero obligado de alimentación antes de cruzar el Alto de La Línea',
  },
  { name: 'Calarcá', department: 'Quindío', coords: [4.5289, -75.6414], geography: 'Cordillera Central (1.573 m)' },
  { name: 'Salento', department: 'Quindío', coords: [4.6375, -75.5703], geography: 'Cordillera Central / Cocora (1.895 m)' },
  { name: 'Santa Rosa de Cabal', department: 'Risaralda', coords: [4.8686, -75.6214], geography: 'Cordillera Central (1.715 m)' },
  {
    name: 'Chinchiná',
    department: 'Caldas',
    coords: [4.9825, -75.6036],
    geography: 'Cordillera Central / Eje Cafetero (1.378 m)',
    isMealStop: true,
    mealNote: 'Paradero cafetero de descanso y alimentación en corredor Medellín–Cali',
  },
  { name: 'Puerto Triunfo', department: 'Antioquia', coords: [5.8722, -74.6419], geography: 'Magdalena Medio (150 m)' },
  { name: 'Doradal', department: 'Antioquia', coords: [5.8994, -74.7392], geography: 'Magdalena Medio (210 m)' },
  { name: 'Cocorná', department: 'Antioquia', coords: [6.0581, -75.1856], geography: 'Cordillera Central (1.300 m)' },
  { name: 'Santuario', department: 'Antioquia', coords: [6.1386, -75.2653], geography: 'Altiplano Oriente (2.150 m)' },
  { name: 'Marinilla', department: 'Antioquia', coords: [6.1742, -75.3358], geography: 'Altiplano Oriente (2.120 m)' },
  { name: 'Rionegro', department: 'Antioquia', coords: [6.1533, -75.3742], geography: 'Valle de San Nicolás (2.125 m)' },
  { name: 'Barbosa (Ant.)', department: 'Antioquia', coords: [6.4375, -75.3314], geography: 'Norte del Aburrá (1.300 m)' },
  { name: 'Cisneros', department: 'Antioquia', coords: [6.5394, -75.0886], geography: 'Nordeste Antioqueño (1.050 m)' },
  { name: 'Maceo / Vegachí', department: 'Antioquia', coords: [6.7742, -74.7981], geography: 'Nordeste Antioqueño' },
  { name: 'Remedios', department: 'Antioquia', coords: [7.0289, -74.6939], geography: 'Nordeste Antioqueño (700 m)' },
  { name: 'Segovia', department: 'Antioquia', coords: [7.0786, -74.6994], geography: 'Nordeste Antioqueño (650 m)' },
  { name: 'Zaragoza', department: 'Antioquia', coords: [7.4906, -74.8672], geography: 'Bajo Cauca / Río Nechí (53 m)' },
  { name: 'El Bagre', department: 'Antioquia', coords: [7.6033, -74.8094], geography: 'Bajo Cauca (50 m)' },
  {
    name: 'La Pintada',
    department: 'Antioquia',
    coords: [5.7478, -75.6056],
    geography: 'Cañón del Río Cauca (600 m)',
    isMealStop: true,
    mealNote: 'Paradero estratégico de comidas en vía Medellín–Cali',
  },
  { name: 'Supía', department: 'Caldas', coords: [5.4481, -75.6494], geography: 'Cañón del Cauca / Occidente (1.183 m)' },
  { name: 'Santa Fe de Antioquia', department: 'Antioquia', coords: [6.5569, -75.8281], geography: 'Cañón del Cauca (550 m)' },
  { name: 'Dabeiba', department: 'Antioquia', coords: [7.0014, -76.2614], geography: 'Cordillera Occidental (450 m)' },
  { name: 'Chigorodó', department: 'Antioquia', coords: [7.6694, -76.6811], geography: 'Planicie de Urabá (34 m)' },
  { name: 'Santa Rosa de Osos', department: 'Antioquia', coords: [6.6472, -75.4608], geography: 'Altiplano Norte (2.550 m)' },
  { name: 'Yarumal', department: 'Antioquia', coords: [6.9631, -75.4169], geography: 'Cordillera Central (2.265 m)' },
  { name: 'Valdivia', department: 'Antioquia', coords: [7.1631, -75.4394], geography: 'Vertiente Bajo Cauca' },
  { name: 'Tarazá', department: 'Antioquia', coords: [7.5844, -75.3989], geography: 'Bajo Cauca (125 m)' },
  {
    name: 'Caucasia',
    department: 'Antioquia',
    coords: [7.9865, -75.1936],
    geography: 'Llanura Bajo Cauca (50 m)',
    isMealStop: true,
    mealNote: 'Paradero de comidas y relevo rumbo a Montería y Cartagena',
  },

  // Valle del Cauca, Cordillera Occidental & Pacífico / Sur
  {
    name: 'Cartago',
    department: 'Valle del Cauca',
    coords: [4.7464, -75.9117],
    geography: 'Norte del Valle del Cauca (917 m)',
    isMealStop: true,
    mealNote: 'Paradero gastronómico del norte del Valle en ruta Cali–Medellín',
  },
  { name: 'Zarzal', department: 'Valle del Cauca', coords: [4.3958, -76.0711], geography: 'Valle Geográfico del Cauca (916 m)' },
  { name: 'La Paila', department: 'Valle del Cauca', coords: [4.3336, -76.0669], geography: 'Valle del Cauca (940 m)' },
  { name: 'Tuluá', department: 'Valle del Cauca', coords: [4.0847, -76.1953], geography: 'Valle del Cauca (960 m)' },
  { name: 'Buga', department: 'Valle del Cauca', coords: [3.9008, -76.2978], geography: 'Valle del Cauca (969 m)' },
  { name: 'Palmira', department: 'Valle del Cauca', coords: [3.5394, -76.3036], geography: 'Valle del Cauca (1.001 m)' },
  { name: 'Dagua', department: 'Valle del Cauca', coords: [3.6569, -76.6889], geography: 'Cordillera Occidental (828 m)' },
  { name: 'Santander de Quilichao', department: 'Cauca', coords: [3.0094, -76.4849], geography: 'Valle del Cauca / Cauca (1.071 m)' },
  { name: 'Piendamó', department: 'Cauca', coords: [2.6403, -76.5281], geography: 'Cordillera Central / Popayán (1.685 m)' },
  { name: 'El Bordo', department: 'Cauca', coords: [2.1158, -76.9828], geography: 'Valle del Patía (980 m)' },
  { name: 'Chachagüí', department: 'Nariño', coords: [1.3592, -77.2842], geography: 'Nudo de los Pastos (1.950 m)' },
  { name: 'Túquerres', department: 'Nariño', coords: [1.0872, -77.6186], geography: 'Altiplano Nariñense (3.104 m)' },
  { name: 'Ricaurte', department: 'Nariño', coords: [1.2094, -77.9942], geography: 'Piedemonte Pacífico / Selva' },
  { name: 'Tadó', department: 'Chocó', coords: [5.2658, -76.5644], geography: 'Selva del Chocó Biogeográfico' },

  // Llanos Orientales (Orinoquía) & Selva Amazónica
  { name: 'Acacías', department: 'Meta', coords: [3.9869, -73.7578], geography: 'Piedemonte Llanero (522 m)' },
  { name: 'Granada', department: 'Meta', coords: [3.5461, -73.7069], geography: 'Llanura del Ariari / Llanos (372 m)' },
  { name: 'Puerto López', department: 'Meta', coords: [4.0844, -72.9553], geography: 'Llanos Orientales (180 m)' },
  { name: 'Puerto Gaitán', department: 'Meta', coords: [4.3133, -72.0817], geography: 'Altillanura / Llanos Orientales' },
  { name: 'Restrepo', department: 'Meta', coords: [4.2625, -73.5625], geography: 'Piedemonte Llanero (570 m)' },
  { name: 'Villanueva', department: 'Casanare', coords: [4.6075, -72.9286], geography: 'Llanos de Casanare (420 m)' },
  { name: 'Aguazul', department: 'Casanare', coords: [5.1728, -72.5469], geography: 'Llanos de Casanare (290 m)' },
  { name: 'Paz de Ariporo', department: 'Casanare', coords: [5.8808, -71.8917], geography: 'Sabana de Casanare / Llanos' },
  { name: 'Tame', department: 'Arauca', coords: [6.4606, -71.7361], geography: 'Piedemonte Araucano / Llanos' },
  { name: 'San Vicente del Caguán', department: 'Caquetá', coords: [2.1147, -74.7694], geography: 'Transición Selva Amazónica (280 m)' },
  { name: 'El Paujil', department: 'Caquetá', coords: [1.5719, -75.3272], geography: 'Piedemonte Amazónico' },
  { name: 'Puerto Asís', department: 'Putumayo', coords: [0.5044, -76.5011], geography: 'Selva Amazónica (250 m)' },

  // Llanura del Caribe & La Guajira
  { name: 'Planeta Rica', department: 'Córdoba', coords: [8.4092, -75.5842], geography: 'Sabana del Caribe (87 m)' },
  { name: 'Sahagún', department: 'Córdoba', coords: [8.9464, -75.4425], geography: 'Sabana de Córdoba (71 m)' },
  { name: 'Lorica', department: 'Córdoba', coords: [9.2367, -75.8136], geography: 'Bajo Sinú / Caribe (7 m)' },
  { name: 'Sincelejo', department: 'Sucre', coords: [9.2952, -75.3977], geography: 'Sabana de Sucre (213 m)' },
  { name: 'El Carmen de Bolívar', department: 'Bolívar', coords: [9.7175, -75.1203], geography: 'Montes de María (152 m)' },
  { name: 'Magangué', department: 'Bolívar', coords: [9.2422, -74.7547], geography: 'Depresión Momposina (49 m)' },
  { name: 'Arjona', department: 'Bolívar', coords: [10.2558, -75.3447], geography: 'Llanura Caribe (63 m)' },
  { name: 'Sabanalarga', department: 'Atlántico', coords: [10.6311, -74.9206], geography: 'Llanura del Atlántico (99 m)' },
  { name: 'Ciénaga', department: 'Magdalena', coords: [11.0069, -74.2478], geography: 'Litoral Caribe (10 m)' },
  { name: 'Fundación', department: 'Magdalena', coords: [10.5206, -74.185], geography: 'Piedemonte Sierra Nevada (45 m)' },
  { name: 'Bosconia', department: 'Cesar', coords: [9.9769, -73.8861], geography: 'Valle del Cesar (117 m)' },
  { name: 'Curumaní', department: 'Cesar', coords: [9.1997, -73.5439], geography: 'Valle del Cesar (112 m)' },
  {
    name: 'Aguachica',
    department: 'Cesar',
    coords: [8.3084, -73.6194],
    geography: 'Valle del Cesar (162 m)',
    isMealStop: true,
    mealNote: 'Paradero clave de comidas en la Ruta del Sol',
  },
  { name: 'San Alberto', department: 'Cesar', coords: [7.7564, -73.3919], geography: 'Magdalena Medio / Cesar (125 m)' },
  { name: 'Palomino', department: 'La Guajira', coords: [11.2464, -73.5608], geography: 'Litoral Caribe / Sierra Nevada' },
  { name: 'Maicao', department: 'La Guajira', coords: [11.3778, -72.2397], geography: 'Península de La Guajira (52 m)' },
  { name: 'Facatativá', department: 'Cundinamarca', coords: [4.8136, -74.3545], geography: 'Sabana Occidente / Cordillera Oriental (2.586 m)' },
  { name: 'Sasaima', department: 'Cundinamarca', coords: [4.9647, -74.4358], geography: 'Cordillera Oriental (1.191 m)' },
  { name: 'Puerto Libre', department: 'Cundinamarca', coords: [5.7211, -74.6392], geography: 'Valle del Magdalena Medio (160 m)' },
  { name: 'Dagotá (Magdalena Medio)', department: 'Santander', coords: [6.7422, -74.1288], geography: 'Magdalena Medio / Cimitarra (110 m)' },
  { name: 'Agustín Codazzi', department: 'Cesar', coords: [10.0369, -73.2372], geography: 'Valle del Cesar (131 m)' },
  { name: 'La Paz', department: 'Cesar', coords: [10.3861, -73.1728], geography: 'Valle del Cesar / Serranía del Perijá (165 m)' },
  { name: 'Cambao', department: 'Cundinamarca', coords: [4.9061, -74.7908], geography: 'Valle del Alto Magdalena (215 m)' },
  { name: 'La Virginia', department: 'Risaralda', coords: [4.8964, -75.8825], geography: 'Cañón del Río Cauca (899 m)' },
  { name: 'Coveñas', department: 'Sucre', coords: [9.4053, -75.6914], geography: 'Golfo de Morrosquillo / Caribe (2 m)' },
  { name: 'Tolú', department: 'Sucre', coords: [9.5244, -75.5797], geography: 'Golfo de Morrosquillo / Caribe (2 m)' },
  { name: 'San Juan del Cesar', department: 'La Guajira', coords: [10.7711, -73.0031], geography: 'Sur de La Guajira (213 m)' },
  { name: 'Albania', department: 'La Guajira', coords: [11.1608, -72.5922], geography: 'Llanura Guajira (120 m)' },
  { name: 'El Banco', department: 'Magdalena', coords: [9.0005, -73.9742], geography: 'Depresión Momposina / Río Magdalena (25 m)' },
  { name: 'El Bongo', department: 'Sucre', coords: [9.4422, -75.0419], geography: 'Sabana de Sucre / Bolívar (85 m)' },
  { name: 'Vianí', department: 'Cundinamarca', coords: [4.8736, -74.5625], geography: 'Cordillera Oriental / Provincia del Magdalena (1.489 m)' },
  { name: 'Guarne', department: 'Antioquia', coords: [6.2803, -75.4425], geography: 'Altiplano Oriente Antioqueño (2.150 m)' },
  { name: 'Galapa', department: 'Atlántico', coords: [10.8964, -74.8872], geography: 'Área Metropolitana Barranquilla (83 m)' },
  { name: 'Turbo', department: 'Antioquia', coords: [8.0933, -76.7278], geography: 'Golfo de Urabá / Caribe (2 m)' },
  { name: 'Necoclí', department: 'Antioquia', coords: [8.4264, -76.7847], geography: 'Litoral de Urabá / Caribe (8 m)' },
  { name: 'Arboletes', department: 'Antioquia', coords: [8.8508, -76.4269], geography: 'Litoral Caribe Antioqueño (4 m)' },
  { name: 'Rionegro (Santander)', department: 'Santander', coords: [7.2642, -73.1494], geography: 'Cordillera Oriental / Norte de Bucaramanga (590 m)' },
  { name: 'El Playón', department: 'Santander', coords: [7.4706, -73.2044], geography: 'Cordillera Oriental / Ruta Bucaramanga–San Alberto (470 m)' },
  { name: 'Urumita', department: 'La Guajira', coords: [10.5625, -73.0128], geography: 'Sur de La Guajira / Serranía del Perijá (255 m)' },
  { name: 'Villanueva (La Guajira)', department: 'La Guajira', coords: [10.6058, -72.9789], geography: 'Sur de La Guajira (250 m)' },
  { name: 'Fonseca', department: 'La Guajira', coords: [10.8858, -72.8483], geography: 'Valle del Río Ranchería / La Guajira (118 m)' },
  { name: 'Plato', department: 'Magdalena', coords: [9.7903, -74.7825], geography: 'Ribera Río Magdalena / Llanura Caribe (20 m)' },
  { name: 'Calamar', department: 'Bolívar', coords: [10.2511, -74.9144], geography: 'Canal del Dique / Río Magdalena (10 m)' },
  { name: 'Saravena', department: 'Arauca', coords: [6.9569, -71.8744], geography: 'Piedemonte del Sarare / Arauca (260 m)' },
  { name: 'Los Palmitos', department: 'Sucre', coords: [9.3806, -75.2681], geography: 'Sabana de Sucre / Puerta de Hierro (165 m)' },
  { name: 'San Pedro', department: 'Sucre', coords: [9.3956, -75.0631], geography: 'Transversal Depresión Momposina (85 m)' },
  {
    name: 'Mompox',
    department: 'Bolívar',
    coords: [9.2394, -74.425],
    geography: 'Isla de Mompox / Depresión Momposina (20 m)',
    isMealStop: true,
    mealNote: 'Paradero patrimonial en la ruta por la Depresión Momposina',
  },
  { name: 'Isnos', department: 'Huila', coords: [1.9297, -76.2161], geography: 'Macizo Colombiano / Sur del Huila (2.075 m)' },
  { name: 'San Onofre', department: 'Sucre', coords: [9.7361, -75.5247], geography: 'Llanura Caribe / Montes de María (30 m)' },
  { name: 'El Burro', department: 'Cesar', coords: [9.0281, -73.6358], geography: 'Valle del Cesar / Cruce Ruta del Sol (45 m)' },
  { name: 'Auto Sur', department: 'Bogotá D.C.', coords: [4.5944, -74.1687], geography: 'Salida Autopista Sur / Bosa (2.560 m)' },
  { name: 'Granada (Cundinamarca)', department: 'Cundinamarca', coords: [4.5186, -74.3514], geography: 'Cordillera Oriental / Autopista Sur (2.500 m)' },
  { name: 'La Vega', department: 'Cundinamarca', coords: [4.9994, -74.3397], geography: 'Cordillera Oriental / Autopista Medellín (1.215 m)' },
  { name: 'El Korán', department: 'Cundinamarca', coords: [5.6844, -74.6312], geography: 'Magdalena Medio / Puerto Salgar (175 m)', isMealStop: true, mealNote: 'Paradero vial y estación de servicio en la Ruta del Sol' },
  { name: 'Caldas (Antioquia)', department: 'Antioquia', coords: [6.0911, -75.6358], geography: 'Sur del Valle de Aburrá (1.750 m)' },
  { name: 'Santa Bárbara', department: 'Antioquia', coords: [5.8744, -75.5664], geography: 'Suroeste Antioqueño / Cañón del Cauca (1.800 m)' },
  { name: 'Cimitarra', department: 'Santander', coords: [6.3144, -73.9494], geography: 'Magdalena Medio / Carare (190 m)' },
  { name: 'Vélez', department: 'Santander', coords: [6.0131, -73.6725], geography: 'Cordillera Oriental / Provincia de Vélez (2.050 m)' },
];

function quickKm(a: [number, number], b: [number, number]): number {
  const dLat = (a[0] - b[0]) * 111.32;
  const dLon = (a[1] - b[1]) * 111.32 * Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180));
  return Math.sqrt(dLat * dLat + dLon * dLon);
}

function closestPointOnPath(
  target: [number, number],
  path: [number, number][]
): { minDistKm: number; progress: number } {
  if (path.length === 0) return { minDistKm: 9999, progress: 0 };
  let minDist = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < path.length; i++) {
    const d = quickKm(target, path[i]);
    if (d < minDist) {
      minDist = d;
      bestIdx = i;
    }
  }
  const progress = path.length > 1 ? bestIdx / (path.length - 1) : 0;
  return { minDistKm: minDist, progress };
}

export function detectPeajesAlongPath(path: [number, number][]): PeajeInfo[] {
  const matched: PeajeInfo[] = [];
  for (const p of COLOMBIA_PEAJES) {
    const { minDistKm, progress } = closestPointOnPath(p.coords, path);
    if (minDistKm <= 14 && progress > 0.02 && progress < 0.98) {
      matched.push({ ...p, progressOnRoute: Number(progress.toFixed(3)) });
    }
  }
  return matched.sort((a, b) => (a.progressOnRoute ?? 0) - (b.progressOnRoute ?? 0));
}

export function detectTownsAlongPath(
  path: [number, number][],
  originCity: string,
  destCity: string
): IntermediateStopPoint[] {
  const oLow = originCity.toLowerCase();
  const dLow = destCity.toLowerCase();
  const matched: IntermediateStopPoint[] = [];

  for (const t of COLOMBIA_TOWNS) {
    const tLow = t.name.toLowerCase();
    if (oLow.includes(tLow) || dLow.includes(tLow)) continue;
    const { minDistKm, progress } = closestPointOnPath(t.coords, path);
    if (minDistKm <= 15 && progress > 0.05 && progress < 0.95) {
      matched.push({
        name: t.name,
        department: t.department,
        coords: t.coords,
        progressOnRoute: Number(progress.toFixed(3)),
        geography: t.geography,
        isMealStop: t.isMealStop,
        mealNote: t.mealNote,
      });
    }
  }
  const ordered = matched.sort((a, b) => a.progressOnRoute - b.progressOnRoute);
  const spaced: IntermediateStopPoint[] = [];
  for (const stop of ordered) {
    const last = spaced[spaced.length - 1];
    // Always preserve meal stops if reasonably spaced (>= 5%), otherwise >= 7.5%
    const minGap = stop.isMealStop ? 0.045 : 0.075;
    if (!last || stop.progressOnRoute - last.progressOnRoute >= minGap) {
      spaced.push(stop);
    }
  }
  return spaced.slice(0, 10);
}
