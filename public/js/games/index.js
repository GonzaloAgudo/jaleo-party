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

export const TAGS = {
  vs: { label: 'TODOS CONTRA TODOS', color: '#ff3b6b' },
  coop: { label: 'COOPERATIVO', color: '#2ee59d' },
  team: { label: 'POR EQUIPOS', color: '#3db8ff' },
  social: { label: 'SOCIAL', color: '#ffb000' },
};

export const GAME_LIST = [sumo, duelo, champan, bomba, carrera, daltonico, banderazo, portero, reloj, raro, autos, pesca, atraco, berrido, avaricia, zombis, barra, simon, soga, almas, probable, farol, impostor, garabatos, tabu];
export const GAMES = Object.fromEntries(GAME_LIST.map((g) => [g.id, g]));
