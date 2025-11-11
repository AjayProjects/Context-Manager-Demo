import { createContext, useContext } from 'react';

export const GraphContext = createContext(null);
export const useGraphContext = () => useContext(GraphContext);

