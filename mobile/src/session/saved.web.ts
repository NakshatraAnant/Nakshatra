/** Browser preview for development only: nothing is kept between visits. */
export const keepSaved = () => () => undefined;
export const restoreSaved = () => Promise.resolve();
export const wipeSaved = () => Promise.resolve();
