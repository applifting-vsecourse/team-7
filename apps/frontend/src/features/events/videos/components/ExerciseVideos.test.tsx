import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import { ZodError } from "zod";

import { endpoint } from "@/test/endpoint";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { createExerciseVideo } from "@/test/fixtures/videos";
import { server } from "@/test/msw";
import { installNativeMultipart } from "@/test/nativeMultipart";

import type { ExerciseVideo } from "@/features/events/videos/api/videosQueryOptions";
import {
  playbackQueryOptions,
  videosQueryOptions,
} from "@/features/events/videos/api/videosQueryOptions";
import type * as VideoUpload from "@/features/events/videos/lib/videoUpload";

import { ExerciseVideos } from "./ExerciseVideos";

installNativeMultipart();

const validate = vi.hoisted(() => vi.fn<(file: File) => Promise<void>>());
const upload = vi.fn<(file: FormDataEntryValue | null) => void>();
const videosPath = endpoint("dogs/dog-a/sessions/:sessionId/videos");
const playbackPath = `${videosPath}/:videoId/playback`;
let videos: ExerciseVideo[];

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "user-a" } }),
}));
vi.mock("@/features/events/videos/lib/videoUpload", async (importOriginal) => ({
  ...(await importOriginal<typeof VideoUpload>()),
  validateVideo: validate,
}));

function setup(tileHasVideo = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(["subscription", "user-a"], createPlusSubscription());
  const busy = vi.fn();
  const view = render(
    <QueryClientProvider client={client}>
      <ExerciseVideos
        dogId="dog-a"
        sessionId="session-a"
        tileHasVideo={tileHasVideo}
        onBusyChange={busy}
      />
    </QueryClientProvider>,
  );
  return { ...view, client, busy, user: userEvent.setup() };
}
const uploadButton = () => screen.getByRole("button", { name: "Upload video" });
function selectFile(container: HTMLElement) {
  const file = new File(["video"], "clip.mp4", { type: "video/mp4" });
  fireEvent.change(container.querySelector('input[type="file"]')!, {
    target: { files: [file] },
  });
  return file;
}
beforeEach(() => {
  videos = [];
  upload.mockClear();
  validate.mockReset().mockResolvedValue(undefined);
  server.use(
    http.get(endpoint("users/me/subscription"), () =>
      HttpResponse.json(createPlusSubscription()),
    ),
    http.get(videosPath, () => HttpResponse.json(videos)),
    http.get(playbackPath, () =>
      HttpResponse.json({
        url: "https://storage.example/video.mp4",
        expiresIn: 3600,
      }),
    ),
    http.post(videosPath, async ({ request }) => {
      const file = (await request.formData()).get("file");
      upload(file);
      const video = createExerciseVideo("v1", "pending");
      videos = [video];
      return HttpResponse.json(
        { id: video.id, status: video.status, createdAt: video.createdAt },
        { status: 202 },
      );
    }),
    http.delete(`${videosPath}/:videoId`, ({ params }) => {
      if (!videos.some((video) => video.id === params.videoId)) {
        return HttpResponse.json(
          { message: "Video not found" },
          { status: 404 },
        );
      }
      videos = videos.filter((video) => video.id !== params.videoId);
      return new HttpResponse(null, { status: 202 });
    }),
  );
});
afterEach(cleanup);

describe("exercise videos", () => {
  it("keeps videos and upload capacity separate when switching training sessions", async () => {
    server.use(
      http.get(videosPath, ({ params }) =>
        HttpResponse.json(
          params.sessionId === "session-a"
            ? [
                createExerciseVideo("v1"),
                createExerciseVideo("v2"),
                createExerciseVideo("v3"),
              ]
            : [],
        ),
      ),
    );
    const { rerender, client, busy } = setup();
    await screen.findByText("You can add at most 3 videos.");
    const showSession = (sessionId: string) =>
      rerender(
        <QueryClientProvider client={client}>
          <ExerciseVideos
            dogId="dog-a"
            sessionId={sessionId}
            tileHasVideo={false}
            onBusyChange={busy}
          />
        </QueryClientProvider>,
      );
    showSession("session-b");
    await waitFor(() => expect(uploadButton()).toBeEnabled());
    expect(
      screen.queryByRole("button", { name: "Play video 1" }),
    ).not.toBeInTheDocument();
    showSession("session-a");
    await screen.findByText("You can add at most 3 videos.");
    expect(
      screen.getByRole("button", { name: "Play video 3" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Upload video" }),
    ).not.toBeInTheDocument();
  });

  it("uploads multipart only after local validation and refreshes processing status", async () => {
    const validation = Promise.withResolvers<void>();
    validate.mockReturnValueOnce(validation.promise);
    const { container, busy } = setup();
    await waitFor(() => expect(uploadButton()).toBeEnabled());
    const file = selectFile(container);
    await waitFor(() => expect(busy).toHaveBeenCalledWith(true));
    expect(upload).not.toHaveBeenCalled();
    validation.resolve();
    await screen.findByText("Processing…");
    expect(validate).toHaveBeenCalledWith(file);
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ name: "clip.mp4", type: "video/mp4", size: 5 }),
    );
    expect(busy).toHaveBeenCalledWith(true);
    await waitFor(() => expect(busy).toHaveBeenLastCalledWith(false));
  });
  it("only plays videos in training history", async () => {
    videos = [createExerciseVideo("v1"), createExerciseVideo("v2", "failed")];
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <ExerciseVideos
          dogId="dog-a"
          sessionId="session-a"
          tileHasVideo
          readOnly
        />
      </QueryClientProvider>,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Play video 1" }),
      ).toBeEnabled(),
    );
    expect(screen.queryByRole("button", { name: "Play video 2" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Remove video/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Upload video" })).toBeNull();
    expect(screen.queryByLabelText("Upload video")).toBeNull();
  });
  describe("keeping the calendar tile's Video indicator in step", () => {
    const spies = new WeakMap<
      QueryClient,
      MockInstance<QueryClient["invalidateQueries"]>
    >();
    const spy = (client: QueryClient) => {
      spies.set(client, vi.spyOn(client, "invalidateQueries"));
      return client;
    };
    const tileRefreshes = (client: QueryClient) =>
      spies
        .get(client)!
        .mock.calls.filter(([filters]) =>
          ["events", "dogProfiles"].includes(String(filters?.queryKey?.[0])),
        ).length;

    it("leaves the tiles alone while they agree with the list", async () => {
      videos = [createExerciseVideo("v1")];
      const { client } = setup(true);
      spy(client);
      await screen.findByRole("button", { name: "Play video 1" });
      await client.invalidateQueries({ queryKey: ["sessionVideos"] });
      expect(tileRefreshes(client)).toBe(0);
    });

    it("refreshes them after an upload, and stops once the tile caught up", async () => {
      const { container, client, rerender, busy } = setup();
      spy(client);
      await waitFor(() => expect(uploadButton()).toBeEnabled());
      selectFile(container);
      await screen.findByText("Processing…");
      await waitFor(() => expect(tileRefreshes(client)).toBe(2));
      rerender(
        <QueryClientProvider client={client}>
          <ExerciseVideos
            dogId="dog-a"
            sessionId="session-a"
            tileHasVideo
            onBusyChange={busy}
          />
        </QueryClientProvider>,
      );
      await client.invalidateQueries({ queryKey: ["sessionVideos"] });
      expect(tileRefreshes(client)).toBe(2);
    });

    it("refreshes them when processing failed while the dialog was closed", async () => {
      videos = [createExerciseVideo("v1", "failed")];
      const client = spy(
        new QueryClient({ defaultOptions: { queries: { retry: false } } }),
      );
      render(
        <QueryClientProvider client={client}>
          <ExerciseVideos
            dogId="dog-a"
            sessionId="session-a"
            tileHasVideo
            onBusyChange={vi.fn()}
          />
        </QueryClientProvider>,
      );
      await screen.findByText(
        "Video processing failed. Remove it and upload again.",
      );
      await waitFor(() => expect(tileRefreshes(client)).toBe(2));
    });

    it("refreshes them after the last video is removed", async () => {
      videos = [createExerciseVideo("v1")];
      const { client, user } = setup(true);
      spy(client);
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Remove video 1" }),
        ).toBeEnabled(),
      );
      await user.click(screen.getByRole("button", { name: "Remove video 1" }));
      await waitFor(() => expect(tileRefreshes(client)).toBe(2));
    });
  });
  it("does not upload rejected local files and permits selecting the same file again", async () => {
    validate.mockRejectedValueOnce(new Error("videos.tooLong"));
    const { container } = setup();
    await waitFor(() => expect(uploadButton()).toBeEnabled());
    selectFile(container);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "at most 60 seconds",
    );
    expect(upload).not.toHaveBeenCalled();
    await waitFor(() => expect(uploadButton()).toBeEnabled());
    selectFile(container);
    expect(await screen.findByText("Processing…")).toBeVisible();
  });
  it("shows upload failures and unlocks the picker", async () => {
    server.use(http.post(videosPath, () => HttpResponse.error()));
    const { container } = setup();
    await waitFor(() => expect(uploadButton()).toBeEnabled());
    selectFile(container);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be uploaded",
    );
    expect(uploadButton()).toBeEnabled();
  });
  it("hides upload at three videos and restores it after removing one", async () => {
    videos = [
      createExerciseVideo("v1"),
      createExerciseVideo("v2"),
      createExerciseVideo("v3"),
    ];
    const { user } = setup();
    await screen.findByText("You can add at most 3 videos.");
    expect(
      screen.queryByRole("button", { name: "Upload video" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove video 1" }));
    await waitFor(() => expect(uploadButton()).toBeEnabled());
    expect(screen.getAllByRole("button", { name: /Play video/ })).toHaveLength(
      2,
    );
  });
  it("opens playable video and recovers from a playback URL error", async () => {
    videos = [createExerciseVideo("v1")];
    const { user, client } = setup();
    const play = await screen.findByRole("button", { name: "Play video 1" });
    const thumbnailKey = playbackQueryOptions(
      "user-a",
      "dog-a",
      "session-a",
      "v1",
    ).queryKey;
    await waitFor(() =>
      expect(client.getQueryData(thumbnailKey)).toBeDefined(),
    );
    server.use(
      http.get(playbackPath, () => HttpResponse.error(), { once: true }),
    );
    await user.click(play);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be played",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(
        screen.getByLabelText("Exercise video", { selector: "video" }),
      ).toHaveAttribute("controls"),
    );
    await user.click(screen.getByRole("button", { name: "Close video" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
  it("lets the user retry a list error", async () => {
    server.use(
      http.get(videosPath, () => HttpResponse.error(), { once: true }),
    );
    const { user } = setup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be loaded",
    );
    expect(uploadButton()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(uploadButton()).toBeEnabled());
  });
  it("keeps failed jobs removable", async () => {
    videos = [
      { ...createExerciseVideo("v1", "failed"), error: "invalidVideo" },
    ];
    setup();
    expect(
      await screen.findByText("Choose a valid MP4, MOV or WebM video."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Play video 1" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Remove video 1" }),
    ).toBeEnabled();
  });
  it("rejects malformed video metadata before caching it", async () => {
    server.use(
      http.get(videosPath, () =>
        HttpResponse.json([{ ...createExerciseVideo("v1"), duration: "42" }]),
      ),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const query = videosQueryOptions("user-a", "dog-a", "session-a");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("polls active jobs and stops for terminal statuses", () => {
    const interval = videosQueryOptions(
      "user-a",
      "dog-a",
      "session-a",
    ).refetchInterval;
    expect(typeof interval).toBe("function");
    if (typeof interval !== "function") {
      throw new Error("Expected polling function");
    }
    const query = (status: ExerciseVideo["status"]) =>
      ({ state: { data: [createExerciseVideo("v1", status)] } }) as Parameters<
        typeof interval
      >[0];
    for (const status of ["uploading", "pending", "processing"] as const) {
      expect(interval(query(status))).toBe(5000);
    }
    for (const status of ["completed", "failed"] as const) {
      expect(interval(query(status))).toBe(false);
    }
  });
});
