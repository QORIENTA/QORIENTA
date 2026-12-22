export type Product = "sizing" | "envelope-planner" | "evidence-clock" | "cutover-rehearsal";
export type Profile = "none" | "ascii" | "accent" | "version" | "custom";
type Size = {variant:512|768|1024;limit:number;format:"raw"|"spki";profile:Profile;addedBytes:number;reserve:0|128};
type Dates = {validThrough:string;reviewDays:0|1|7};
export type Input = {step:number} & (
  | ({product:"sizing"|"envelope-planner"} & Size)
  | ({product:"evidence-clock"} & Dates)
  | ({product:"cutover-rehearsal"} & Size & Dates)
);
export type Result = {
  rawBytes?:number;spkiBytes?:number;margin?:number;
  stages?:{name:string;used:number;limit:number;margin:number}[];
  firstOver?:string|null;firstBelowReserve?:string|null;
  launch?:string;checks?:{name:string;due:boolean;daysShort:number}[];
  openChecks?:number;daysShort?:number;expired?:boolean;withinBuffer?:boolean;
};
export type Comparison = {
  status:"match"|"review"; reasons:string[]; reproduce:boolean; savedInput:Input;
  saved:Result; current:Result; digest:string; savedVersions:typeof versions;
};
export const schema:string;
export const products:readonly Product[];
export const versions:Readonly<{engine:string;sdk:string;sdkRevision:string;fixture:string;policy:string}>;
type Digest = {digest(algorithm:string, data:Uint8Array<ArrayBuffer>):Promise<ArrayBuffer>};
export function defaultInput(product:Product,step?:number):Input;
export function evaluate(input:Input):Result;
export function encode(input:Input,subtle?:Digest):Promise<string>;
export function replay(text:string,currentInput?:Input|null,subtle?:Digest):Promise<Comparison>;
