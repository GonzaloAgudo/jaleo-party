// Catálogo de minijuegos. Cada módulo exporta { id, name, emoji, tag, min, desc, how, host(H), ctrl(C) }.
import sumo from './sumo.js';
import duelo from './duelo.js';
import champan from './champan.js';
import bomba from './bomba.js';
import carrera from './carrera.js';
import daltonico from './daltonico.js';
import probable from './probable.js';
import farol from './farol.js';
import impostor from './impostor.js';
import garabatos from './garabatos.js';
import zombis from './zombis.js';
import barra from './barra.js';
import soga from './soga.js';
import avaricia from './avaricia.js';
import simon from './simon.js';
import pesca from './pesca.js';
import atraco from './atraco.js';
import autos from './autos.js';
import tabu from './tabu.js';
import berrido from './berrido.js';
import banderazo from './banderazo.js';
import portero from './portero.js';
import reloj from './reloj.js';
import raro from './raro.js';
import almas from './almas.js';
import gota from './gota.js';
import semaforo from './semaforo.js';
import huida from './huida.js';
import color from './color.js';
import tamano from './tamano.js';
import topos from './topos.js';
import cubos from './cubos.js';
import trile from './trile.js';
import cruza from './cruza.js';
import cabezas from './cabezas.js';
import cartas from './cartas.js';

export const TAGS = {
  vs: { label: 'TODOS CONTRA TODOS', color: '#ff3b6b' },
  coop: { label: 'COOPERATIVO', color: '#2ee59d' },
  team: { label: 'POR EQUIPOS', color: '#3db8ff' },
  social: { label: 'SOCIAL', color: '#ffb000' },
};

export const GAME_LIST = [
  sumo, duelo, semaforo, champan, gota, bomba, carrera, huida, cruza, daltonico, banderazo, portero, cubos, reloj, raro, topos, trile,
  color, tamano, autos, pesca, atraco, berrido, avaricia, zombis, barra, simon, soga, cabezas, almas, probable, farol, impostor, garabatos, tabu, cartas,
];
export const GAMES = Object.fromEntries(GAME_LIST.map((g) => [g.id, g]));
