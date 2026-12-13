package app.lifeos.capture;

import org.json.JSONObject;

final class FinanceCatalog {
    static synchronized void refresh(Store store,String owner,String credentials) throws Exception {
        JSONObject result=Api.call("/api/capture/finance",null,credentials);
        if(!credentials.equals(store.get("credentials"))||!owner.equals(store.user()))return;
        store.put("categories:"+owner,result.getJSONArray("categories").toString());
        store.put("refreshCategories","");
    }
}
