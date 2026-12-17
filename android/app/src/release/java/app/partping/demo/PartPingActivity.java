package app.partping.mobile;

import android.net.Uri;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

public final class PartPingActivity extends LauncherActivity {
    @Override protected Uri getLaunchingUrl() {
        Uri url = super.getLaunchingUrl();
        Uri home = Uri.parse(getString(R.string.home));
        return home.getScheme().equals(url.getScheme()) && home.getAuthority().equals(url.getAuthority())
            ? url : home;
    }
}

