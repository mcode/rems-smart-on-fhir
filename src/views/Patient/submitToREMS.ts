import axios from 'axios';
import type { Dispatch, SetStateAction } from 'react';
import type { Card as HooksCard, Hook } from '../../cds-hooks/resources/HookTypes';

export const submitToREMS = (
  cdsUrl: string | null,
  cdsHook: Hook | null,
  setHooksCards: Dispatch<SetStateAction<HooksCard[]>>
) => {
  if (cdsUrl) {
    const promise = axios.post(cdsUrl, cdsHook);
    promise.then(
      response => {
        setHooksCards(response.data.cards);
      },
      error => console.log(error)
    );
  } else {
    console.error(`No defined CDS URL for '${cdsHook}'.`);
  }
};
