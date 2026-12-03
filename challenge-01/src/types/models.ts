export interface LetterInput {
  letterId: string;
  child: string;
  text: string;
}

export interface WishesResult {
  letterId: string;
  child: string;
  wishes: string[];
}

export interface NiceListResult {
  letterId: string;
  child: string;
  wishes: string[];
  niceScore: number;
}

export interface GiftAssignment {
  letterId: string;
  child: string;
  wishes: string[];
  niceScore: number;
  giftCode: string;
}
