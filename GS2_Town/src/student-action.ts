import {icon} from './icons.ts'

export const action=(key:string,name:string,i?:string,accent='',attr='')=>`<button data-pick="${key}" class="s-choice ${accent}" ${attr}>${i?icon(i):''}<span>${name}</span></button>`
