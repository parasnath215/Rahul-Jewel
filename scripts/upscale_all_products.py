import os
import glob
from concurrent.futures import ProcessPoolExecutor, as_completed
from PIL import Image, ImageFilter, ImageEnhance

def upscale_image(file_path, scale=2, max_dim_threshold=1800):
    try:
        with Image.open(file_path) as img:
            orig_w, orig_h = img.size

            # Skip if already high-resolution (e.g. >= 1800px on longest side)
            if max(orig_w, orig_h) >= max_dim_threshold:
                return False
                
            new_w = int(orig_w * scale)
            new_h = int(orig_h * scale)
            
            is_png = file_path.lower().endswith('.png')
            
            if img.mode == 'RGBA':
                r, g, b, a = img.split()
                rgb = Image.merge('RGB', (r, g, b))
                
                # 1. Lanczos high-order sinc interpolation
                rgb_resized = rgb.resize((new_w, new_h), Image.Resampling.LANCZOS)
                a_resized = a.resize((new_w, new_h), Image.Resampling.LANCZOS)
                
                # 2. Refined Unsharp Mask on RGB to restore edge crispness and sparkle
                rgb_sharp = rgb_resized.filter(ImageFilter.UnsharpMask(radius=1.2, percent=125, threshold=2))
                
                # 3. Micro-contrast enhancement for gold & diamonds
                enhancer = ImageEnhance.Contrast(rgb_sharp)
                rgb_final = enhancer.enhance(1.03)
                
                # Re-merge channels with pristine transparent alpha
                r_f, g_f, b_f = rgb_final.split()
                final_img = Image.merge('RGBA', (r_f, g_f, b_f, a_resized))
                final_img.save(file_path, 'PNG', compress_level=6)
                
            elif img.mode == 'RGB':
                rgb_resized = img.resize((new_w, new_h), Image.Resampling.LANCZOS)
                rgb_sharp = rgb_resized.filter(ImageFilter.UnsharpMask(radius=1.2, percent=125, threshold=2))
                enhancer = ImageEnhance.Contrast(rgb_sharp)
                final_img = enhancer.enhance(1.02)
                
                if is_png:
                    final_img.save(file_path, 'PNG', compress_level=6)
                else:
                    final_img.save(file_path, 'JPEG', quality=95, subsampling=0)
            else:
                converted = img.convert('RGB')
                rgb_resized = converted.resize((new_w, new_h), Image.Resampling.LANCZOS)
                rgb_sharp = rgb_resized.filter(ImageFilter.UnsharpMask(radius=1.2, percent=125, threshold=2))
                if is_png:
                    rgb_sharp.save(file_path, 'PNG', compress_level=6)
                else:
                    rgb_sharp.save(file_path, 'JPEG', quality=95, subsampling=0)
                    
            print(f"Upscaled: {file_path} ({orig_w}x{orig_h} -> {new_w}x{new_h})")
            return True
    except Exception as e:
        print(f"Error upscaling {file_path}: {e}")
        return False

def main():
    assets_root = 'assets'
    skip_files = {'favicon.png'}
    targets = []

    for root, _, files in os.walk(assets_root):
        for fname in sorted(files):
            if fname.lower() in skip_files:
                continue
            if not fname.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                continue
            targets.append(os.path.join(root, fname))

    count = 0
    with ProcessPoolExecutor() as executor:
        futures = {executor.submit(upscale_image, p, 2, 1800): p for p in targets}
        for fut in as_completed(futures):
            if fut.result():
                count += 1

    print(f"\n==========================================", flush=True)
    print(f"Successfully upscaled {count} images (banners, products & assets)!", flush=True)
    print(f"==========================================", flush=True)

if __name__ == '__main__':
    main()
