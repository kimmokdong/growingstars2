import {coverArt} from './student-art.ts'

export const action=(key:string,name:string,i?:string,accent='',attr='')=>`<button data-pick="${key}" class="s-choice ${accent}" ${attr}>${i?coverArt(key,i):''}<span>${name}</span></button>`
