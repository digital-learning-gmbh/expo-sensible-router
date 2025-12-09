import { usePathname, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { createContext, useContext, useEffect, useState } from "react";
import { BackHandler, Platform, View } from "react-native";
import { IconButton } from "./icon-button";

type InhouseRoutePath = string;
type InhouseRouteParams = Record<string, string | undefined>;

type InhouseRoute = { path: InhouseRoutePath; params: InhouseRouteParams };

export type InhouseRouter = {
  history: readonly InhouseRoute[];
  push: (path: string, params?: InhouseRouteParams) => void;
  popAndPush: (path: string, params?: InhouseRouteParams) => void;
  resetAndPush: (path: string, params?: InhouseRouteParams) => void;
  reset: () => void;
  back: () => void;
  setParams: (params: InhouseRouteParams, overwrite?: boolean) => void;
};

const InhouseRouterContext = createContext<InhouseRouter>({
  history: [],
  push: () => null,
  popAndPush: () => null,
  resetAndPush: () => null,
  reset: () => null,
  back: () => null,
  setParams: () => null,
});

const InhouseRouteDefault = { path: "/", params: {} };

type BlockerHandler = () => boolean;

type Blocker = {
  blocker?: BlockerHandler;
  block: (handler?: BlockerHandler) => void;
  unblock: () => void;
};

const BlockerContext = createContext<Blocker>({
  blocker: undefined,
  block: () => null,
  unblock: () => null,
});

export const useInhouseRouter = () => useContext(InhouseRouterContext);

export function InhouseRouterProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [history, setHistory] = useState<InhouseRoute[]>([InhouseRouteDefault]);
  const [blocker, setBlocker] = useState<BlockerHandler | undefined>();

  const push = (path: string, params: InhouseRouteParams = {}) => {
    setHistory((history) => [...history, { path, params }]);
    router.push(path);
    router.setParams(params);
  };

  const popAndPush = (path: string, params: InhouseRouteParams = {}) => {
    setHistory((history) => {
      let previous: InhouseRoute[];

      if (history.length === 1) previous = history;
      else previous = history.slice(0, -1);

      router.replace(path);
      router.setParams(params);

      return [...previous, { path, params }];
    });
  };

  const resetAndPush = (path: string, params: InhouseRouteParams = {}) => {
    router.replace(path);
    router.setParams(params);

    setHistory([InhouseRouteDefault, { path, params }]);
  };

  const reset = () => {
    setHistory((history) => {
      if (history.length === 1) return history;

      const route = history[0];
      router.replace(route.path);
      router.setParams(route.params);
      return [history[0]];
    });
  };

  const back = () => {
    setHistory((history) => {
      if (history.length === 1) return history;

      const route = history.at(-2)!;
      router.back();
      router.setParams(route.params);
      return history.slice(0, -1);
    });
  };

  const setParams = (
    params: InhouseRouteParams,
    overwrite: boolean = false
  ) => {
    setHistory((history) => {
      if (history.length === 1) return history;

      const previous = history.at(-1)!;

      const route = {
        ...previous,
        params: overwrite
          ? params
          : {
              ...previous.params,
              ...params,
            },
      };

      router.setParams(params);
      return [...history.slice(0, -1), route];
    });
  };

  useEffect(() => {
    if (pathname !== history.at(-1)!.path) router.replace(history.at(-1)!.path);
  }, [pathname]);

  const block = (handler: BlockerHandler = () => true) => setBlocker(handler);

  const unblock = () => setBlocker(undefined);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (blocker !== undefined) return blocker();

        setHistory((history) => {
          if (history.length === 1) {
            BackHandler.exitApp();
            return history;
          }

          const route = history.at(-2)!;
          router.replace(route.path);
          router.setParams(route.params);
          return history.slice(0, -1);
        });

        return true;
      }
    );
    return () => backHandler.remove();
  }, [blocker]);

  return (
    <InhouseRouterContext.Provider
      value={{
        history,
        push,
        popAndPush,
        resetAndPush,
        reset,
        back,
        setParams,
      }}
    >
      <BlockerContext.Provider
        value={{ blocker, block, unblock }}
      ></BlockerContext.Provider>
      {children}
    </InhouseRouterContext.Provider>
  );
}

export const InhouseRedirect = ({
  handle,
  href,
}:
  | {
      handle: (router: InhouseRouter) => void;
      href?: undefined;
    }
  | {
      handle?: undefined;
      href: string;
    }) => {
  const router = useInhouseRouter();

  useEffect(() => {
    if (handle !== undefined) handle(router);
    if (href !== undefined) router.popAndPush(href);
  }, []);

  return null;
};

export const InhouseHeaderBack = () => {
  const router = useInhouseRouter();

  switch (Platform.OS) {
    case "ios":
      return (
        <View className="-ml-3.5">
          <IconButton onPress={() => router.back()} icon={ArrowLeft} />
        </View>
      );
    case "android":
      return (
        <View className="-ml-3.5 pr-2.5">
          <IconButton onPress={() => router.back()} icon={ArrowLeft} />
        </View>
      );

    default:
      return null;
  }
};

export const useBlocked = (handler?: () => boolean) => {
  const blocker = useContext(BlockerContext);

  useEffect(() => {
    if (handler === undefined) return;
    blocker.block(handler);
    return () => blocker.unblock();
  }, [handler]);
};
