import tiger from "./assets/tiger.png";
import lion from "./assets/lion.png";
import smile from "./assets/smile.png";
import dragon from "./assets/dragon.png";
import cow from "./assets/cow.png";
import cat from "./assets/cat.png";
import bunny from "./assets/bunny.png";
import bicycle from "./assets/bicycle.png";
import penguin from "./assets/penguin.png";
import parrots from "./assets/parrots.png";
import dog from "./assets/dog.png";
import elephant from "./assets/elephant.png";
import car from "./assets/car.png";
import bike from "./assets/bike.png";
import heart from "./assets/heart.png";
import whale from "./assets/whale.png";
import incognito from "./assets/incognito.png";
import robot from "./assets/robot.png";
import chess from "./assets/chess.png";
import helicopter from "./assets/helicopter.png";
export const characters = {
    cow,
    cat,
    bunny,
    bicycle,
    penguin,
    parrots,
    dog,
    elephant,
    car,
    bike,
    heart,
    whale,
    incognito,
    robot,
    chess,
    helicopter,
    tiger,
    lion,
    smile,
    dragon,
} as const;
export type Character = keyof typeof characters | 'custom';
