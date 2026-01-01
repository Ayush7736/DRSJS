import cv from 'opencv.js';

const LINE_COLOR = [0, 140, 255];
const WHITE_COLOR = [255, 255, 255];

function position_data(lmlist) {
    /*
    Extracts and returns key fingertip and hand positions from the landmark list.

    Args:
        lmlist (Array): Array of [x, y] coordinates of keypoints.

    Returns:
        Array: Coordinates of wrist, thumb tip, index mcp, index tip,
               middle mcp, middle tip, ring tip, and pinky tip.
    */
    if (lmlist.length < 21) {
        throw new Error("Landmark list must contain at least 21 points.");
    }

    const keys = [0, 4, 5, 8, 9, 12, 16, 20];  // Indices of relevant landmarks
    return keys.map(i => lmlist[i]);
}

function calculate_distance(p1, p2) {
    /*
    Calculates the Euclidean distance between two points.

    Args:
        p1 (Array): First point [x1, y1].
        p2 (Array): Second point [x2, y2].

    Returns:
        Number: Euclidean distance between the two points.
    */
    const dx = p1[0] - p2[0];
    const dy = p1[1] - p2[1];
    return Math.sqrt(dx * dx + dy * dy);
}

function draw_line(frame, p1, p2, color = LINE_COLOR, thickness = 5) {
    /*
    Draws a line between two points on the given frame.

    Args:
        frame (cv.Mat): The image/frame to draw the line on.
        p1 (Array): First point [x1, y1].
        p2 (Array): Second point [x2, y2].
        color (Array): Color of the outer line.
        thickness (Number): Thickness of the outer line.

    Returns:
        cv.Mat: Modified frame with the drawn line.
    */
    cv.line(frame, new cv.Point(p1[0], p1[1]), new cv.Point(p2[0], p2[1]), color, thickness);
    cv.line(frame, new cv.Point(p1[0], p1[1]), new cv.Point(p2[0], p2[1]), WHITE_COLOR, Math.max(1, Math.floor(thickness / 2)));
    return frame;
}

function overlay_image(target_img, frame, x, y, size = null) {
    /*
    Overlays a target image onto a frame at the given position.

    Args:
        target_img (cv.Mat): Image to be overlaid with an alpha channel.
        frame (cv.Mat): Frame on which the target image is to be overlaid.
        x (Number): X-coordinate for the top-left corner of the overlay.
        y (Number): Y-coordinate for the top-left corner of the overlay.
        size (Array, optional): Size [width, height] to resize the target image. Defaults to null.

    Returns:
        cv.Mat: Modified frame with the overlaid image.
    */
    if (size) {
        try {
            let dsize = new cv.Size(size[0], size[1]);
            let resized = new cv.Mat();
            cv.resize(target_img, resized, dsize, 0, 0, cv.INTER_AREA);
            target_img.delete();
            target_img = resized;
        } catch (e) {
            throw new Error(`Error resizing the target image: ${e.message}`);
        }
    }

    if (target_img.channels() !== 4) {
        throw new Error("Target image must have 4 channels (RGBA).");
    }

    // Split the RGBA channels
    let channels = new cv.MatVector();
    cv.split(target_img, channels);
    let b = channels.get(0);
    let g = channels.get(1);
    let r = channels.get(2);
    let a = channels.get(3);

    let overlay_color = new cv.Mat();
    cv.merge([b, g, r], overlay_color);

    let mask = new cv.Mat();
    cv.medianBlur(a, mask, 5);

    let h = overlay_color.rows;
    let w = overlay_color.cols;

    if (y + h > frame.rows || x + w > frame.cols) {
        b.delete(); g.delete(); r.delete(); a.delete();
        overlay_color.delete(); mask.delete(); channels.delete();
        throw new Error("Overlay exceeds frame boundaries.");
    }

    let roi = frame.roi(new cv.Rect(x, y, w, h));

    let img1_bg = new cv.Mat();
    let img2_fg = new cv.Mat();

    let mask_not = new cv.Mat();
    cv.bitwise_not(mask, mask_not);

    cv.bitwise_and(roi, roi, img1_bg, mask_not);
    cv.bitwise_and(overlay_color, overlay_color, img2_fg, mask);

    cv.add(img1_bg, img2_fg, roi);

    // Clean up
    b.delete(); g.delete(); r.delete(); a.delete();
    overlay_color.delete(); mask.delete(); mask_not.delete();
    img1_bg.delete(); img2_fg.delete(); channels.delete();
    roi.delete();

    return frame;
}
