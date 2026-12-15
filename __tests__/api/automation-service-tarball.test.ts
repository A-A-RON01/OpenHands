import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import AutomationService from "#/api/automation-service/automation-service.api";
import { downloadBlob } from "#/utils/utils";

vi.mock("#/utils/utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("#/utils/utils")>();
  return { ...actual, downloadBlob: vi.fn() };
});

const gzipBytes = () => new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0x01, 0x02]);
const tarBytes = () =>
  new Uint8Array([0x2e, 0x2f, 0x00, 0x00, 0x01, 0x02]); // "./" in a tar header

describe("AutomationService.downloadTarball", () => {
  beforeEach(() => {
    vi.spyOn(AutomationService, "fetchTarballBytes");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("names a gzipped bundle .tar.gz so tar can extract it", async () => {
    // Arrange — the service stores the bundle gzipped (#17948).
    vi.mocked(AutomationService.fetchTarballBytes).mockResolvedValue(
      gzipBytes(),
    );

    // Act
    await AutomationService.downloadTarball("auto-1", "nightly");

    // Assert
    expect(downloadBlob).toHaveBeenCalledWith(
      expect.objectContaining({ type: "application/gzip" }),
      "nightly.tar.gz",
    );
  });

  it("keeps .tar for an uncompressed bundle", async () => {
    // Arrange
    vi.mocked(AutomationService.fetchTarballBytes).mockResolvedValue(
      tarBytes(),
    );

    // Act
    await AutomationService.downloadTarball("auto-1", "nightly");

    // Assert
    expect(downloadBlob).toHaveBeenCalledWith(
      expect.objectContaining({ type: "application/x-tar" }),
      "nightly.tar",
    );
  });
});