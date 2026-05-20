import { IPerson } from "./person.model";

export interface IInvite {
    id?: string;
    confirm?: boolean;
    nameInvite: string;
    totalPersons: number;
    persons: IPerson[];
    sent?: boolean;
    contact?: string;
}
