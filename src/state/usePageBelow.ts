import { useNavigationState } from 'expo-router/react-navigation';

/** The name of the page that Back would show, if there is one. */
export const usePageBelow = () => useNavigationState(({ routes, index }): string | undefined => routes[index - 1]?.name);
