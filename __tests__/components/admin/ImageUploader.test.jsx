/**
 * Tests for ImageUploader component
 *
 * Tests multi-image upload functionality including:
 * - Rendering with empty/existing images
 * - Direct project uploads
 * - URL input mode
 * - Removing images
 * - Maximum images limit
 * - File type/size validation
 * - Upload error handling
 */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImageUploader from "../../../components/admin/ImageUploader";
import { uploadProjectFile } from "@/lib/projectUpload";
import { notify } from "@/components/admin/notice";

jest.mock("@/components/admin/notice", () => ({
  notify: jest.fn(),
}));

jest.mock("@/lib/projectUpload", () => ({ uploadProjectFile: jest.fn() }));

// Helper to create a mock file
const createMockFile = (name, size, type) => {
  const file = new File(["x".repeat(size)], name, { type });
  return file;
};

describe("ImageUploader", () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    uploadProjectFile.mockReset();
    uploadProjectFile.mockResolvedValue("https://blob.vercel-storage.com/test.jpg");
  });

  describe("Rendering", () => {
    it("should render with default label and empty images", () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      expect(screen.getByText(/Project Images/i)).toBeInTheDocument();
      // Text is split across elements, use a function matcher
      expect(
        screen.getByText((_, element) => element?.textContent === "Project Images (0/10)")
      ).toBeInTheDocument();
      expect(screen.getByText(/Click to upload/i)).toBeInTheDocument();
    });

    it("should render with custom label", () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} label="Custom Label" />);

      expect(screen.getByText(/Custom Label/i)).toBeInTheDocument();
    });

    it("should render existing images", () => {
      const images = ["/images/test1.jpg", "/images/test2.jpg"];
      render(<ImageUploader images={images} onChange={mockOnChange} />);

      // Text is split across elements, use a function matcher
      expect(
        screen.getByText((_, element) => element?.textContent === "Project Images (2/10)")
      ).toBeInTheDocument();
      const imageElements = screen.getAllByRole("img");
      expect(imageElements).toHaveLength(2);
      expect(imageElements[0]).toHaveAttribute("src", "/images/test1.jpg");
      expect(imageElements[1]).toHaveAttribute("src", "/images/test2.jpg");
    });

    it("should render images from object format with url property", () => {
      const images = [{ url: "/images/test.jpg" }];
      render(<ImageUploader images={images} onChange={mockOnChange} />);

      const img = screen.getByRole("img");
      expect(img).toHaveAttribute("src", "/images/test.jpg");
    });

    it("should render images from object format with src property", () => {
      const images = [{ src: "/images/test.jpg" }];
      render(<ImageUploader images={images} onChange={mockOnChange} />);

      const img = screen.getByRole("img");
      expect(img).toHaveAttribute("src", "/images/test.jpg");
    });

    it("should show custom maxImages count", () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} maxImages={5} />);

      // Text is split across elements, use a function matcher
      expect(
        screen.getByText((_, element) => element?.textContent === "Project Images (0/5)")
      ).toBeInTheDocument();
    });

    it("should show upload and URL mode toggle buttons", () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      expect(screen.getByRole("button", { name: /upload/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /url/i })).toBeInTheDocument();
    });
  });

  describe("URL Input Mode", () => {
    it("should switch to URL input mode when URL button is clicked", async () => {
      const user = userEvent.setup();
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      await user.click(screen.getByRole("button", { name: /url/i }));

      expect(screen.getByPlaceholderText(/Enter image URL/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /add/i })).toBeInTheDocument();
    });

    it("should add image from URL when Add button is clicked", async () => {
      const user = userEvent.setup();
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      await user.click(screen.getByRole("button", { name: /url/i }));

      const urlInput = screen.getByPlaceholderText(/Enter image URL/i);
      await user.type(urlInput, "https://example.com/image.jpg");
      await user.click(screen.getByRole("button", { name: /add/i }));

      expect(mockOnChange).toHaveBeenCalledWith(["https://example.com/image.jpg"]);
    });

    it("should add image from URL when Enter is pressed", async () => {
      const user = userEvent.setup();
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      await user.click(screen.getByRole("button", { name: /url/i }));

      const urlInput = screen.getByPlaceholderText(/Enter image URL/i);
      await user.type(urlInput, "https://example.com/image.jpg{enter}");

      expect(mockOnChange).toHaveBeenCalledWith(["https://example.com/image.jpg"]);
    });

    it("should not add empty URL", async () => {
      const user = userEvent.setup();
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      await user.click(screen.getByRole("button", { name: /url/i }));
      await user.click(screen.getByRole("button", { name: /add/i }));

      expect(mockOnChange).not.toHaveBeenCalled();
    });

    it("should clear input after adding URL", async () => {
      const user = userEvent.setup();
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      await user.click(screen.getByRole("button", { name: /url/i }));

      const urlInput = screen.getByPlaceholderText(/Enter image URL/i);
      await user.type(urlInput, "https://example.com/image.jpg");
      await user.click(screen.getByRole("button", { name: /add/i }));

      expect(urlInput).toHaveValue("");
    });
  });

  it("rejects plain HTTP image URLs without replacing the existing gallery", () => {
    render(<ImageUploader images={["/images/cover.webp"]} onChange={mockOnChange} />);
    fireEvent.click(screen.getByRole("button", { name: "URL" }));
    fireEvent.change(screen.getByPlaceholderText(/Enter image URL/), {
      target: { value: "http://example.test/image.jpg" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(notify).toHaveBeenCalledWith("Use an HTTPS link or a local image path.", "error");
    expect(mockOnChange).not.toHaveBeenCalled();
  });

  it("supports keyboard and pointer activation, but declines a multi-file drop", () => {
    const { container } = render(<ImageUploader images={[]} onChange={mockOnChange} />);
    const input = container.querySelector('input[type="file"]');
    const picker = screen.getByRole("button", { name: "Choose image" });
    const choose = jest.spyOn(input, "click");
    fireEvent.keyDown(picker, { key: "Enter" });
    fireEvent.keyDown(picker, { key: " " });
    fireEvent.keyDown(picker, { key: "Tab" });
    fireEvent.click(picker);
    expect(choose).toHaveBeenCalledTimes(3);
    const file = createMockFile("cover.png", 10, "image/png");
    expect(fireEvent.dragOver(picker)).toBe(false);
    fireEvent.drop(picker, { dataTransfer: { files: [file, file] } });
    expect(notify).toHaveBeenCalledWith("Drop one image at a time.", "error");
    expect(uploadProjectFile).not.toHaveBeenCalled();
  });

  it("moves alt text and crop metadata with their image when changing gallery order", () => {
    const first = "/images/first.jpg";
    const second = { url: "/images/second.jpg", alt: "Second image", position: "top" };
    const { rerender } = render(<ImageUploader images={[first, second]} onChange={mockOnChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Earlier" }));
    expect(mockOnChange).toHaveBeenLastCalledWith([second, first]);
    rerender(<ImageUploader images={[second, first]} onChange={mockOnChange} />);
    expect(screen.getByLabelText("Alt text for image 1")).toHaveValue(second.alt);
    expect(screen.getByLabelText("Crop focus for image 1")).toHaveValue("top");
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(mockOnChange).toHaveBeenLastCalledWith([first, second]);
  });

  describe("File Upload", () => {
    it("accepts a dropped image through the same direct upload path", async () => {
      const onChange = jest.fn();
      render(<ImageUploader images={[]} onChange={onChange} />);
      const file = createMockFile("cover.png", 1024, "image/png");
      fireEvent.drop(screen.getByRole("button", { name: "Choose image" }), {
        dataTransfer: { files: [file] },
      });
      await waitFor(() =>
        expect(onChange).toHaveBeenCalledWith(["https://blob.vercel-storage.com/test.jpg"])
      );
      expect(uploadProjectFile).toHaveBeenCalledWith(file);
    });

    it("should upload a valid image file", async () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("test.jpg", 1024, "image/jpeg");
      const input = document.querySelector('input[type="file"]');

      await waitFor(() => {
        fireEvent.change(input, { target: { files: [file] } });
      });

      await waitFor(() => {
        expect(uploadProjectFile).toHaveBeenCalledWith(file);
      });

      await waitFor(() => {
        expect(mockOnChange).toHaveBeenCalledWith(["https://blob.vercel-storage.com/test.jpg"]);
        expect(notify).toHaveBeenCalledWith("Image uploaded successfully!");
      });
    });

    it("should show error toast when upload fails", async () => {
      uploadProjectFile.mockRejectedValueOnce(new Error("Upload failed"));

      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("test.jpg", 1024, "image/jpeg");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() => {
        expect(notify).toHaveBeenCalledWith("Failed to upload image", "error");
      });
    });

    it("should show generic error when upload throws", async () => {
      uploadProjectFile.mockRejectedValueOnce(new Error("Network error"));

      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("test.jpg", 1024, "image/jpeg");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() => {
        expect(notify).toHaveBeenCalledWith("Failed to upload image", "error");
      });
    });
  });

  describe("File Validation", () => {
    it("should reject files larger than 10MB", async () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      // Create file larger than 10MB
      const file = createMockFile("large.jpg", 11 * 1024 * 1024, "image/jpeg");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      expect(notify).toHaveBeenCalledWith("File size must be less than 10MB", "error");
      expect(uploadProjectFile).not.toHaveBeenCalled();
    });

    it("should reject invalid file types", async () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("document.pdf", 1024, "application/pdf");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      expect(notify).toHaveBeenCalledWith(
        "Only JPEG, PNG, GIF, and WebP images are allowed",
        "error"
      );
      expect(uploadProjectFile).not.toHaveBeenCalled();
    });

    it("should accept image/jpeg files", async () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("test.jpg", 1024, "image/jpeg");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() => {
        expect(uploadProjectFile).toHaveBeenCalled();
      });
    });

    it("should accept image/png files", async () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("test.png", 1024, "image/png");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() => {
        expect(uploadProjectFile).toHaveBeenCalled();
      });
    });

    it("should accept image/gif files", async () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("test.gif", 1024, "image/gif");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() => {
        expect(uploadProjectFile).toHaveBeenCalled();
      });
    });

    it("should accept image/webp files", async () => {
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      const file = createMockFile("test.webp", 1024, "image/webp");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() => {
        expect(uploadProjectFile).toHaveBeenCalled();
      });
    });
  });

  describe("Maximum Images Limit", () => {
    it("should show error when max images reached and trying to upload", async () => {
      const images = Array(10).fill("/images/test.jpg");
      render(<ImageUploader images={images} onChange={mockOnChange} maxImages={10} />);

      const file = createMockFile("new.jpg", 1024, "image/jpeg");
      const input = document.querySelector('input[type="file"]');

      fireEvent.change(input, { target: { files: [file] } });

      expect(notify).toHaveBeenCalledWith("Maximum 10 images allowed", "error");
      expect(uploadProjectFile).not.toHaveBeenCalled();
    });

    it("should disable URL input when max images reached", async () => {
      const user = userEvent.setup();
      const images = Array(10).fill("/images/test.jpg");
      render(<ImageUploader images={images} onChange={mockOnChange} maxImages={10} />);

      await user.click(screen.getByRole("button", { name: /url/i }));

      const urlInput = screen.getByPlaceholderText(/Enter image URL/i);
      expect(urlInput).toBeDisabled();
    });

    it('should show "Maximum images reached" message when at limit', () => {
      const images = Array(10).fill("/images/test.jpg");
      render(<ImageUploader images={images} onChange={mockOnChange} maxImages={10} />);

      expect(screen.getByText(/Maximum images reached/i)).toBeInTheDocument();
    });

    it("should not add URL when at max images", async () => {
      const user = userEvent.setup();
      const images = Array(10).fill("/images/test.jpg");
      render(<ImageUploader images={images} onChange={mockOnChange} maxImages={10} />);

      await user.click(screen.getByRole("button", { name: /url/i }));

      // The Add button should be disabled
      const addButton = screen.getByRole("button", { name: /add/i });
      expect(addButton).toBeDisabled();
    });
  });

  describe("Removing Images", () => {
    it("should remove an image when remove button is clicked", async () => {
      const user = userEvent.setup();
      const images = ["/images/test1.jpg", "/images/test2.jpg"];
      render(<ImageUploader images={images} onChange={mockOnChange} />);

      // Find the first remove button (there should be one for each image)
      const removeButtons = screen
        .getAllByRole("button")
        .filter((btn) => btn.querySelector('svg path[d*="M6 18L18 6"]'));

      await user.click(removeButtons[0]);

      expect(mockOnChange).toHaveBeenCalledWith(["/images/test2.jpg"]);
    });

    it("should remove the correct image by index", async () => {
      const user = userEvent.setup();
      const images = ["/images/a.jpg", "/images/b.jpg", "/images/c.jpg"];
      render(<ImageUploader images={images} onChange={mockOnChange} />);

      // Find all remove buttons
      const removeButtons = screen
        .getAllByRole("button")
        .filter((btn) => btn.querySelector('svg path[d*="M6 18L18 6"]'));

      // Remove the middle image
      await user.click(removeButtons[1]);

      expect(mockOnChange).toHaveBeenCalledWith(["/images/a.jpg", "/images/c.jpg"]);
    });
  });

  describe("Mode Switching", () => {
    it("should switch between upload and URL modes", async () => {
      const user = userEvent.setup();
      render(<ImageUploader images={[]} onChange={mockOnChange} />);

      // Initially in upload mode
      expect(screen.getByText(/Click to upload/i)).toBeInTheDocument();

      // Switch to URL mode
      await user.click(screen.getByRole("button", { name: /url/i }));
      expect(screen.getByPlaceholderText(/Enter image URL/i)).toBeInTheDocument();
      expect(screen.queryByText(/Click to upload/i)).not.toBeInTheDocument();

      // Switch back to upload mode
      await user.click(screen.getByRole("button", { name: /upload/i }));
      expect(screen.getByText(/Click to upload/i)).toBeInTheDocument();
      expect(screen.queryByPlaceholderText(/Enter image URL/i)).not.toBeInTheDocument();
    });
  });

  describe("Alt Text", () => {
    it("should have proper alt text for images", () => {
      const images = ["/images/test1.jpg", "/images/test2.jpg"];
      render(<ImageUploader images={images} onChange={mockOnChange} />);

      const imageElements = screen.getAllByRole("img");
      expect(imageElements[0]).toHaveAttribute("alt", "Project image 1");
      expect(imageElements[1]).toHaveAttribute("alt", "Project image 2");
    });
  });
});
